import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useT } from "@/lib/i18n";
import { STARFIELD_FOV_DEG, type CameraSurface } from "@/lib/starfield/project";
import { usePrefersReducedMotion } from "@/lib/starfield/motion";
import { loadStarfieldScene } from "../scene/load";
import { webglAvailable } from "../scene/webgl";
import type { HomePayload, WorldBridgeValue } from "./bridge";
import { WorldBridgeContext } from "./bridge";
import { useWorldPose } from "./useWorldPose";

const Scene = lazy(() => loadStarfieldScene());

/**
 * One canvas for every product route.
 *
 * It stays mounted while the outlet swaps dashboard pages, privacy, and the report form. It is not
 * mounted for the redirect interstitial. Hiding the document or losing WebGL takes the loop down.
 * The readable page stays up either way.
 */
export function WorldCanvas({ children }: { children: ReactNode }) {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const pathname = useLocation().pathname;
  const surface: CameraSurface = pathname === "/dashboard" ? "home" : "stage";
  const homeRef = useRef<HomePayload | null>(null);
  const homeKey = useRef("");
  const [paused, setPausedState] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  const [glOk, setGlOk] = useState(webglAvailable);
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [homeTick, setHomeTick] = useState(0);
  const size = useViewport();
  const { pose, drift } = useWorldPose({
    width: size.width,
    height: size.height,
    surface,
    paused,
    enabled: !hidden,
    boundsRef: null,
  });

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const failed = !glOk || blocked;
  const show = !failed && !hidden;

  const bridge = useMemo<WorldBridgeValue>(
    () => ({
      owned: true,
      pose,
      failed,
      setHome: (home) => {
        const key = homeKeyOf(home);
        homeRef.current = home;
        if (key === homeKey.current) return;
        homeKey.current = key;
        setHomeTick((value) => value + 1);
      },
      setPaused: (next) => {
        setPausedState((current) => (current === next ? current : next));
      },
      retry: () => {
        setBlocked(false);
        setGlOk(webglAvailable());
        setAttempt((value) => value + 1);
      },
    }),
    [failed, pose],
  );

  const published = homeRef.current;
  void homeTick;

  return (
    <WorldBridgeContext.Provider value={bridge}>
      {show ? (
        <div
          data-starfield-world=""
          data-stars=""
          data-webgl-canvas=""
          data-surface={surface}
          data-frameloop={reduced ? "demand" : "always"}
          data-drift={drift && !reduced ? "on" : "off"}
          data-reduced-motion={reduced ? "true" : "false"}
          data-parallax={Math.abs(pose.x) > 0.05 || Math.abs(pose.y) > 0.05 ? "on" : "off"}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
        >
          <Suspense fallback={null}>
            <Scene
              key={attempt}
              width={size.width}
              height={size.height}
              fovDeg={STARFIELD_FOV_DEG}
              camera={pose}
              orbs={surface === "home" ? (published?.orbs ?? []) : []}
              lines={surface === "home" ? (published?.lines ?? []) : []}
              reduced={reduced}
              drift={!reduced}
              onContextLost={() => setBlocked(true)}
            />
          </Suspense>
        </div>
      ) : null}
      <div className="relative z-10">{children}</div>
      <p className="sr-only" role="status" data-glass-quality="frosted">
        {t("玻璃使用雾面厚度材质，星空从玻璃边缘和体内透出。")}
      </p>
      {failed ? (
        <div
          role="alert"
          data-webgl-error=""
          className="pointer-events-auto fixed inset-x-0 bottom-16 z-50 mx-auto max-w-lg rounded-xl px-4 py-3 text-center text-sm text-strong"
          data-glass-kind="modal"
        >
          <p className="glass-copy rounded-lg px-3 py-2">
            {t("星空无法绘制。当前页面仍可使用，需要 WebGL 才能显示星空。")}
            <span className="mt-1 block text-muted">{t("此浏览器无法显示三维星空。请刷新，或换一个支持 WebGL 的浏览器。")}</span>
            <button type="button" className="mt-2 text-link" onClick={bridge.retry}>
              {t("重新尝试显示")}
            </button>
          </p>
        </div>
      ) : null}
    </WorldBridgeContext.Provider>
  );
}

function homeKeyOf(home: HomePayload | null): string {
  if (!home) return "";
  const orbs = home.orbs.map((orb) => [orb.id, orb.x.toFixed(1), orb.y.toFixed(1), orb.z.toFixed(1), orb.dimmed ? 1 : 0, orb.dragging ? 1 : 0].join(":")).join("|");
  const lines = home.lines.map((line) => `${line.from}-${line.to}-${line.hot ? 1 : 0}`).join("|");
  return `${orbs}#${lines}`;
}

function useViewport(): { width: number; height: number } {
  const [size, setSize] = useState(() => ({
    width: typeof window === "undefined" ? 1200 : Math.max(320, window.innerWidth),
    height: typeof window === "undefined" ? 800 : Math.max(320, window.innerHeight),
  }));
  useEffect(() => {
    const read = () => setSize({ width: Math.max(320, window.innerWidth), height: Math.max(320, window.innerHeight) });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return size;
}
