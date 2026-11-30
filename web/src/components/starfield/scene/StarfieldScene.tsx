import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { STAR_LAYERS, starPositions } from "@/lib/starfield/depth";
import type { GlassSample } from "@/lib/starfield/glass";
import { glassBox } from "@/lib/starfield/glass";
import { cameraBasis, screenToWorld, type ProjectionFrame } from "@/lib/starfield/project";
import { readGlassSamples } from "../world/readGlass";
import { MAX_PIXEL_RATIO } from "./webgl";
import type { SceneLine, SceneOrb, StarfieldSceneProps } from "./types";
import { useOrbTexture } from "./textures";

/**
 * The site-wide world.
 *
 * Three point buffers for the deep field, one sphere per short link, line segments for the MST, and a
 * thick frosted slab for each glass control. The camera may yaw a few degrees and drift very slowly.
 * Reduced motion snaps. The canvas never receives pointer events; the DOM does.
 */

const GLASS_CAP = 80;

function tokenColor(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function ignoreRaycast(): void {
  // Background stars, group lines, and glass are not picked. The DOM is the hit target.
}

function roundStarTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  if (ctx) {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.35, "rgba(255,255,255,0.9)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  }
  texture.needsUpdate = true;
  return texture;
}

function StarLayers({ width, height, color }: { width: number; height: number; color: string }) {
  const sprite = useMemo(() => roundStarTexture(), []);
  const layers = useMemo(
    () =>
      STAR_LAYERS.map((layer) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(starPositions(layer, width, height), 3));
        return { layer, geometry };
      }),
    [width, height],
  );

  useEffect(
    () => () => {
      sprite.dispose();
      layers.forEach((entry) => entry.geometry.dispose());
    },
    [layers, sprite],
  );

  return (
    <>
      {layers.map(({ layer, geometry }) => (
        <points key={layer.id} geometry={geometry} raycast={ignoreRaycast} frustumCulled={false}>
          <pointsMaterial
            map={sprite}
            color={color}
            size={layer.size}
            sizeAttenuation
            depthWrite={false}
            transparent
            opacity={layer.opacity}
            alphaTest={0.05}
          />
        </points>
      ))}
    </>
  );
}

function applyBasis(camera: THREE.Camera, pose: { x: number; y: number; z: number; yaw: number; pitch: number }): void {
  const { right, up, forward } = cameraBasis(pose);
  const matrix = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(right.x, right.y, right.z),
    new THREE.Vector3(up.x, up.y, up.z),
    new THREE.Vector3(-forward.x, -forward.y, -forward.z),
  );
  camera.quaternion.setFromRotationMatrix(matrix);
  camera.updateMatrixWorld();
}

function CameraRig({
  pose,
  reduced,
}: {
  pose: { x: number; y: number; z: number; yaw: number; pitch: number };
  reduced: boolean;
}) {
  const { camera, invalidate } = useThree();
  const target = useMemo(() => new THREE.Quaternion(), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);

  useLayoutEffect(() => {
    if (!reduced) return;
    camera.position.set(pose.x, pose.y, pose.z);
    applyBasis(camera, pose);
  }, [camera, pose, reduced]);

  useFrame((_, delta) => {
    const k = reduced ? 1 : 1 - Math.exp(-8 * delta);
    camera.position.x += (pose.x - camera.position.x) * k;
    camera.position.y += (pose.y - camera.position.y) * k;
    camera.position.z += (pose.z - camera.position.z) * k;
    const { right, up, forward } = cameraBasis(pose);
    matrix.makeBasis(
      new THREE.Vector3(right.x, right.y, right.z),
      new THREE.Vector3(up.x, up.y, up.z),
      new THREE.Vector3(-forward.x, -forward.y, -forward.z),
    );
    target.setFromRotationMatrix(matrix);
    if (reduced) camera.quaternion.copy(target);
    else camera.quaternion.slerp(target, k);
    const dx = pose.x - camera.position.x;
    const dy = pose.y - camera.position.y;
    const dz = pose.z - camera.position.z;
    if (dx * dx + dy * dy + dz * dz > 0.01 || camera.quaternion.angleTo(target) > 0.0004) invalidate();
  });

  return null;
}

function iconMaterial(texture: THREE.Texture, grayscale: boolean, opacity: number): THREE.Material {
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, toneMapped: false });
  if (!grayscale) return material;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        float gray = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 ink = mix(vec3(0.96), vec3(gray), sampledDiffuseColor.a);
        diffuseColor *= vec4(ink, 1.0);
      #endif
      `,
    );
  };
  material.customProgramCacheKey = () => "grayscale-favicon";
  return material;
}

function OrbMesh({
  orb,
  frame,
  reduced,
  body,
  positions,
}: {
  orb: SceneOrb;
  frame: ProjectionFrame;
  reduced: boolean;
  body: string;
  positions: Map<number, THREE.Vector3>;
}) {
  const group = useRef<THREE.Group>(null);
  const seen = useRef(false);
  const { texture, grayscale } = useOrbTexture(orb);
  const { invalidate } = useThree();
  const lift = orb.dragging ? 18 : 0;
  const target = screenToWorld(orb.x, orb.y, orb.z + lift, frame);
  const opacity = orb.dimmed ? 0.35 : 1;
  const material = useMemo(() => iconMaterial(texture, grayscale, opacity), [texture, grayscale, opacity]);

  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    const node = group.current;
    if (!node) return;
    if (!seen.current || reduced || orb.dragging) {
      node.position.set(target.x, target.y, target.z);
      seen.current = true;
    }
    positions.set(orb.id, node.position);
  }, [orb.dragging, orb.id, positions, reduced, target.x, target.y, target.z]);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    if (reduced || orb.dragging) {
      node.position.set(target.x, target.y, target.z);
    } else {
      const k = 1 - Math.exp(-10 * delta);
      node.position.x += (target.x - node.position.x) * k;
      node.position.y += (target.y - node.position.y) * k;
      node.position.z += (target.z - node.position.z) * k;
    }
    positions.set(orb.id, node.position);
    const dx = target.x - node.position.x;
    const dy = target.y - node.position.y;
    const dz = target.z - node.position.z;
    if (dx * dx + dy * dy + dz * dz > 0.04) invalidate();
  });

  const radius = orb.r;
  return (
    <group ref={group} scale={orb.dragging ? 1.06 : 1}>
      <mesh>
        <sphereGeometry args={[radius, 32, 24]} />
        <meshStandardMaterial color={body} roughness={0.4} metalness={0.08} transparent={opacity < 1} opacity={opacity} />
      </mesh>
      <mesh position={[0, 0, radius + 0.6]} raycast={ignoreRaycast} material={material}>
        <circleGeometry args={[radius * 0.62, 40]} />
      </mesh>
    </group>
  );
}

function LineSet({
  segments,
  positions,
  color,
  opacity,
}: {
  segments: SceneLine[];
  positions: Map<number, THREE.Vector3>;
  color: string;
  opacity: number;
}) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Math.max(1, segments.length) * 6), 3));
    return geo;
  }, [segments.length]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const attr = geometry.getAttribute("position");
    if (!(attr instanceof THREE.BufferAttribute)) return;
    segments.forEach((segment, index) => {
      const from = positions.get(segment.from);
      const to = positions.get(segment.to);
      if (!from || !to) return;
      attr.setXYZ(index * 2, from.x, from.y, from.z);
      attr.setXYZ(index * 2 + 1, to.x, to.y, to.z);
    });
    attr.needsUpdate = true;
    geometry.setDrawRange(0, segments.length * 2);
  });

  if (segments.length === 0) return null;
  return (
    <lineSegments geometry={geometry} raycast={ignoreRaycast} frustumCulled={false}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
}

const GLASS_VERT = `
  varying vec3 vNormal;
  varying vec3 vLocal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLASS_FRAG = `
  varying vec3 vNormal;
  varying vec3 vLocal;
  uniform vec3 uColor;
  uniform vec3 uBrand;
  uniform float uBrandMix;
  uniform float uLift;
  uniform float uRadius;
  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    vec3 n = normalize(vNormal);
    if (abs(n.z) > 0.65) {
      float dist = roundBox(vLocal.xy, vec2(0.5), uRadius);
      if (dist > 0.0) discard;
    }
    float fres = pow(1.0 - abs(n.z), 1.5);
    float side = smoothstep(0.2, 0.95, 1.0 - abs(n.z));
    vec3 base = mix(uColor, uBrand, uBrandMix);
    vec3 edge = vec3(0.95, 0.96, 0.98);
    vec3 col = mix(base, edge, fres * (0.62 + uLift) + side * 0.35);
    float alpha = 0.14 + fres * 0.58 + side * 0.34 + uLift * 0.12;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
  }
`;

function glassMaterial(color: string, brand: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uBrand: { value: new THREE.Color(brand) },
      uBrandMix: { value: 0 },
      uLift: { value: 0 },
      uRadius: { value: 0.12 },
    },
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
  });
}

function GlassSlabs({
  frame,
  reduced,
  color,
  brand,
}: {
  frame: ProjectionFrame;
  reduced: boolean;
  color: string;
  brand: string;
}) {
  const group = useRef<THREE.Group>(null);
  const pool = useRef<{ mesh: THREE.Mesh; material: THREE.ShaderMaterial; geometry: THREE.BoxGeometry }[]>([]);

  useEffect(() => {
    const current = pool.current;
    return () => {
      current.forEach((entry) => {
        entry.geometry.dispose();
        entry.material.dispose();
      });
    };
  }, []);

  useFrame(() => {
    const root = group.current;
    if (!root) return;
    // Samples are in viewport pixels. The canvas origin makes them local to this frame.
    const host = document.querySelector("[data-webgl-canvas]");
    const origin = host?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const samples = readGlassSamples(document, { x: origin.left, y: origin.top }).slice(0, GLASS_CAP);
    while (pool.current.length < samples.length) {
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const material = glassMaterial(color, brand);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.raycast = ignoreRaycast;
      mesh.renderOrder = 8;
      root.add(mesh);
      pool.current.push({ mesh, material, geometry });
    }
    pool.current.forEach((entry, index) => {
      const sample: GlassSample | undefined = samples[index];
      entry.mesh.visible = sample != null;
      if (!sample) return;
      const box = glassBox(sample, frame, reduced);
      entry.mesh.position.set(box.x, box.y, box.z);
      entry.mesh.scale.set(box.width, box.height, box.depth);
      entry.material.uniforms.uRadius!.value = 0.14;
      entry.material.uniforms.uBrandMix!.value = box.tone === "brand" ? 1 : 0;
      entry.material.uniforms.uLift!.value = box.lift > 0 ? 1 : 0;
      entry.material.uniforms.uColor!.value.set(color);
    });
  });

  return <group ref={group} />;
}

function Field(props: StarfieldSceneProps & { page: string; ink: string; line: string; glass: string; brand: string }) {
  const positions = useMemo(() => new Map<number, THREE.Vector3>(), []);
  const frame: ProjectionFrame = {
    width: props.width,
    height: props.height,
    fovDeg: props.fovDeg,
    camera: props.camera,
  };
  const hot = props.lines.filter((line) => line.hot);
  const cold = props.lines.filter((line) => !line.hot);

  return (
    <>
      <color attach="background" args={[props.page]} />
      <fog attach="fog" args={[props.page, 980, 4600]} />
      <ambientLight intensity={0.62} />
      <directionalLight position={[48, 90, 180]} intensity={0.95} />
      <directionalLight position={[-70, -24, 80]} intensity={0.28} />
      <CameraRig pose={props.camera} reduced={props.reduced} />
      <StarLayers width={props.width} height={props.height} color={props.ink} />
      {props.orbs.map((orb) => (
        <OrbMesh key={orb.id} orb={orb} frame={frame} reduced={props.reduced} body={props.ink} positions={positions} />
      ))}
      <LineSet segments={cold} positions={positions} color={props.line} opacity={0.55} />
      <LineSet segments={hot} positions={positions} color={props.line} opacity={0.9} />
      <GlassSlabs frame={frame} reduced={props.reduced} color={props.glass} brand={props.brand} />
    </>
  );
}

export default function StarfieldScene(props: StarfieldSceneProps) {
  const page = tokenColor("--color-subtle", "#151517");
  const ink = tokenColor("--color-strong", "#f9fafb");
  const line = tokenColor("--color-strong", "#f9fafb");
  const glass = tokenColor("--color-canvas", "#232324");
  const brand = tokenColor("--color-brand", "#4f46e5");
  const loop = props.reduced || !props.drift ? "demand" : "always";

  return (
    <Canvas
      aria-hidden
      dpr={[1, MAX_PIXEL_RATIO]}
      frameloop={loop}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      camera={{
        fov: props.fovDeg,
        near: 1,
        far: 8000,
        position: [props.camera.x, props.camera.y, props.camera.z],
      }}
      onCreated={({ gl }) => {
        gl.setPixelRatio(Math.min(gl.getPixelRatio(), MAX_PIXEL_RATIO));
        gl.setClearColor(page, 1);
        const canvas = gl.domElement;
        canvas.setAttribute("aria-hidden", "true");
        canvas.tabIndex = -1;
        canvas.style.pointerEvents = "none";
        canvas.addEventListener("webglcontextlost", (event) => {
          event.preventDefault();
          props.onContextLost();
        });
      }}
      style={{ display: "block", width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <Field {...props} page={page} ink={ink} line={line} glass={glass} brand={brand} />
    </Canvas>
  );
}
