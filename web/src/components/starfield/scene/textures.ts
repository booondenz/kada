import { useEffect, useState } from "react";
import * as THREE from "three";
import { orbMark, type OrbMark } from "@/lib/starfield/favicon";
import type { SceneOrb } from "./types";

/**
 * Orb faces, built before they are shown.
 *
 * A favicon is loaded once per orb and sampled in a shader so it can be grayscale without reading pixels
 * back (the Google endpoint does not send CORS headers). A file link is a drawn file mark. Anything else
 * is a letter. Nothing here calls the preview API.
 */

const SIZE = 128;
const cache = new Map<string, THREE.Texture>();

function roleColors(): { paper: string; ink: string } {
  if (typeof document === "undefined") return { paper: "#f9fafb", ink: "#151517" };
  const styles = getComputedStyle(document.documentElement);
  return {
    paper: styles.getPropertyValue("--color-strong").trim() || "#f9fafb",
    ink: styles.getPropertyValue("--color-subtle").trim() || "#151517",
  };
}

function paintTexture(key: string, paint: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  let texture: THREE.Texture;
  if (!ctx) {
    const data = new Uint8Array([249, 250, 251, 255]);
    texture = new THREE.DataTexture(data, 1, 1);
    texture.needsUpdate = true;
  } else {
    paint(ctx, SIZE);
    texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, texture);
  return texture;
}

export function monogramTexture(letter: string): THREE.Texture {
  const text = letter.slice(0, 1) || "?";
  return paintTexture(`mono:${text}`, (ctx, size) => {
    const colors = roleColors();
    ctx.fillStyle = colors.paper;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = colors.ink;
    ctx.font = `600 ${Math.round(size * 0.46)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, size / 2, size / 2 + size * 0.02);
  });
}

export function fileMarkTexture(): THREE.Texture {
  return paintTexture("file", (ctx, size) => {
    const colors = roleColors();
    ctx.fillStyle = colors.paper;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.ink;
    ctx.fillStyle = colors.ink;
    ctx.lineWidth = Math.max(4, size * 0.045);
    ctx.lineJoin = "round";
    const x = size * 0.34;
    const y = size * 0.22;
    const w = size * 0.32;
    const h = size * 0.56;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.58, y);
    ctx.lineTo(x + w, y + h * 0.22);
    ctx.lineTo(x + w * 0.58, y + h * 0.22);
    ctx.closePath();
    ctx.fill();
  });
}

function textureForMark(mark: OrbMark): THREE.Texture {
  if (mark.kind === "file") return fileMarkTexture();
  if (mark.kind === "monogram") return monogramTexture(mark.text);
  return monogramTexture(mark.fallback);
}

function loadFavicon(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        resolve(texture);
      },
      undefined,
      () => reject(new Error("favicon failed")),
    );
  });
}

export function markOf(orb: Pick<SceneOrb, "uploadId" | "originalUrl" | "shortCode">): OrbMark {
  return orbMark({ upload_id: orb.uploadId, original_url: orb.originalUrl, short_code: orb.shortCode });
}

/**
 * The face for one orb.
 *
 * The letter (or the file mark) is ready on the first frame. A favicon replaces it if the image arrives;
 * if it does not, the letter stays. The load is an effect, not a step of the render loop.
 */
export function useOrbTexture(orb: SceneOrb): { texture: THREE.Texture; grayscale: boolean } {
  const mark = markOf(orb);
  const [texture, setTexture] = useState<THREE.Texture>(() => textureForMark(mark));
  const grayscale = mark.kind === "favicon";

  useEffect(() => {
    const next = textureForMark(mark);
    setTexture(next);
    if (mark.kind !== "favicon") return;
    let cancelled = false;
    let loaded: THREE.Texture | null = null;
    loadFavicon(mark.url)
      .then((incoming) => {
        if (cancelled) {
          incoming.dispose();
          return;
        }
        loaded = incoming;
        setTexture(incoming);
      })
      .catch(() => {
        // The letter painted above is the face. A failed icon does not blank the orb.
      });
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
    // The mark is a pure function of these three fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orb.uploadId, orb.originalUrl, orb.shortCode]);

  return { texture, grayscale };
}
