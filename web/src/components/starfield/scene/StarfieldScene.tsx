import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { screenToWorld, type ProjectionFrame } from "@/lib/starfield/project";
import { MAX_PIXEL_RATIO } from "./webgl";
import type { SceneLine, SceneOrb, StarfieldSceneProps } from "./types";
import { useOrbTexture } from "./textures";

/**
 * The dashboard scene.
 *
 * One Points cloud for the background, one mesh per short link, and line segments for the MST the caller
 * already computed in screen pixels. The camera only moves when the pointer does, and reduced motion
 * snaps. Nothing here loops on its own: the frameloop is demand, so a settled scene stops drawing.
 */

function tokenColor(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function starPositions(width: number, height: number): Float32Array {
  const count = Math.max(48, Math.round((width * height) / 14000));
  const coords = new Float32Array(count * 3);
  let seed = 1;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i += 1) {
    coords[i * 3] = (next() - 0.5) * width * 1.2;
    coords[i * 3 + 1] = (next() - 0.5) * height * 1.2;
    coords[i * 3 + 2] = -90 - next() * 160;
  }
  return coords;
}

function ignoreRaycast(): void {
  // Background stars and group lines are not controls. They must not win a pick.
}

function BackgroundStars({ width, height, color }: { width: number; height: number; color: string }) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(starPositions(width, height), 3));
    return geo;
  }, [width, height]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry} raycast={ignoreRaycast} frustumCulled={false}>
      <pointsMaterial color={color} size={1.6} sizeAttenuation depthWrite={false} transparent opacity={0.85} />
    </points>
  );
}

function CameraRig({ pose, reduced }: { pose: { x: number; y: number; z: number }; reduced: boolean }) {
  const { camera, invalidate } = useThree();

  useLayoutEffect(() => {
    if (!reduced) return;
    camera.position.set(pose.x, pose.y, pose.z);
    camera.rotation.set(0, 0, 0);
    camera.updateMatrixWorld();
  }, [camera, pose.x, pose.y, pose.z, reduced]);

  useFrame((_, delta) => {
    const k = reduced ? 1 : 1 - Math.exp(-8 * delta);
    camera.position.x += (pose.x - camera.position.x) * k;
    camera.position.y += (pose.y - camera.position.y) * k;
    camera.position.z = pose.z;
    camera.rotation.set(0, 0, 0);
    const dx = pose.x - camera.position.x;
    const dy = pose.y - camera.position.y;
    if (dx * dx + dy * dy > 0.01) invalidate();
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
        <meshStandardMaterial
          color={body}
          roughness={0.4}
          metalness={0.08}
          transparent={opacity < 1}
          opacity={opacity}
        />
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
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segments.length * 6), 3));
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
  });

  if (segments.length === 0) return null;
  return (
    <lineSegments geometry={geometry} raycast={ignoreRaycast} frustumCulled={false}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
}

function Field(props: StarfieldSceneProps & { page: string; ink: string; line: string }) {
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
      <ambientLight intensity={0.62} />
      <directionalLight position={[48, 90, 140]} intensity={0.95} />
      <directionalLight position={[-70, -24, 50]} intensity={0.28} />
      <CameraRig pose={props.camera} reduced={props.reduced} />
      <BackgroundStars width={props.width} height={props.height} color={props.ink} />
      {props.orbs.map((orb) => (
        <OrbMesh key={orb.id} orb={orb} frame={frame} reduced={props.reduced} body={props.ink} positions={positions} />
      ))}
      <LineSet segments={cold} positions={positions} color={props.line} opacity={0.55} />
      <LineSet segments={hot} positions={positions} color={props.line} opacity={0.9} />
    </>
  );
}

export default function StarfieldScene(props: StarfieldSceneProps) {
  const page = tokenColor("--color-subtle", "#151517");
  const ink = tokenColor("--color-strong", "#f9fafb");
  const line = tokenColor("--color-strong", "#f9fafb");

  return (
    <Canvas
      aria-hidden
      dpr={[1, MAX_PIXEL_RATIO]}
      frameloop="demand"
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      camera={{
        fov: props.fovDeg,
        near: 1,
        far: Math.max(props.camera.z * 8, 2000),
        position: [props.camera.x, props.camera.y, props.camera.z],
      }}
      onCreated={({ gl }) => {
        gl.setPixelRatio(Math.min(gl.getPixelRatio(), MAX_PIXEL_RATIO));
        gl.setClearColor(page, 1);
        const canvas = gl.domElement;
        canvas.setAttribute("aria-hidden", "true");
        canvas.tabIndex = -1;
        canvas.addEventListener("webglcontextlost", (event) => {
          event.preventDefault();
          props.onContextLost();
        });
      }}
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      <Field {...props} page={page} ink={ink} line={line} />
    </Canvas>
  );
}
