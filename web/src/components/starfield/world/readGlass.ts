/**
 * Which DOM rectangles the scene should thicken.
 *
 * Explicit `data-glass-kind` marks a surface (the bar, the card, the stage). Primary and secondary
 * buttons carry `glass-kind-button` from `buttonClass`, so management pages do not grow a second, flat
 * button set. Background stars are not in this list.
 */

import { GLASS_Z, type GlassKind } from "@/lib/starfield/depth";
import type { GlassSample } from "@/lib/starfield/glass";

const KINDS = new Set<string>(Object.keys(GLASS_Z));

function kindOf(element: HTMLElement): GlassKind | null {
  const named = element.dataset.glassKind;
  if (named && KINDS.has(named)) return named as GlassKind;
  if (element.classList.contains("glass-kind-button")) return "button";
  return null;
}

function toneOf(element: HTMLElement): GlassSample["tone"] {
  if (element.dataset.glassTone === "brand" || element.classList.contains("glass-tone-brand")) return "brand";
  if (element.dataset.glassTone === "neutral") return "neutral";
  return "glass";
}

function lifted(element: HTMLElement): boolean {
  return element.matches(":hover") || element.matches(":focus-within") || element.dataset.glassLift === "1";
}

/** Rectangles in the same pixel space as the canvas (top-left origin). */
export function readGlassSamples(root: ParentNode, origin = { x: 0, y: 0 }): GlassSample[] {
  const nodes = root.querySelectorAll<HTMLElement>("[data-glass-kind], .glass-kind-button");
  const samples: GlassSample[] = [];
  const seen = new Set<HTMLElement>();
  nodes.forEach((element) => {
    if (seen.has(element)) return;
    seen.add(element);
    const kind = kindOf(element);
    if (!kind) return;
    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    samples.push({
      kind,
      tone: toneOf(element),
      x: rect.left - origin.x,
      y: rect.top - origin.y,
      width: rect.width,
      height: rect.height,
      lift: lifted(element),
    });
  });
  return samples;
}
