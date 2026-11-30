/**
 * Motion drives the bar, the card, and the expand layer through the Web Animations API.
 *
 * happy-dom rejects the animation's finished promise when it is cancelled, and Motion cancels on
 * every unmount, so the suite would fail on an unhandled AbortError. This stand-in finishes
 * immediately and cancels quietly. It is test-only.
 */

interface QuietAnimation extends Animation {
  onfinish: ((this: Animation, ev: AnimationPlaybackEvent) => void) | null;
}

function quietAnimation(): QuietAnimation {
  let onfinish: QuietAnimation["onfinish"] = null;
  const resolved = Promise.resolve(undefined as unknown as Animation);
  const animation = {
    finished: resolved,
    ready: resolved,
    playState: "finished",
    playbackRate: 1,
    startTime: 0,
    currentTime: 0,
    pending: false,
    id: "",
    replaceState: "active",
    timeline: null,
    effect: null,
    play() {},
    pause() {},
    reverse() {},
    persist() {},
    commitStyles() {},
    finish() {
      onfinish?.call(animation, new Event("finish") as AnimationPlaybackEvent);
    },
    cancel() {},
    updatePlaybackRate() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
    oncancel: null,
  } as unknown as QuietAnimation;

  Object.defineProperty(animation, "onfinish", {
    configurable: true,
    get: () => onfinish,
    set: (next: QuietAnimation["onfinish"]) => {
      onfinish = next;
      if (typeof next === "function") queueMicrotask(() => next.call(animation, new Event("finish") as AnimationPlaybackEvent));
    },
  });

  return animation;
}

if (typeof Element !== "undefined") {
  Element.prototype.animate = function animate(): Animation {
    return quietAnimation();
  };
}
