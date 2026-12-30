import { ExercisePlayer } from "../vendor/talktofit/player";

/** What the controls show. A new object after every change. */
export interface StageState {
  frame: number;
  playing: boolean;
  /** Whether the clip is in its exit. */
  leaving: boolean;
  breath: "inhale" | "exhale" | null;
  /** The wrong form that still shows, also partly during a change. */
  wrong: string | null;
}

export interface Stage {
  player: ExercisePlayer;
  subscribe: (listener: () => void) => () => void;
  state: () => StageState;
  dispose: () => void;
}

/** Puts a TalktoFit player in an element. This file is the only way to Three.js, so import it with `import()`. */
export function createStage(host: HTMLElement, onLost: () => void): Stage {
  const listeners = new Set<() => void>();
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const read = (): StageState => ({
    frame: player.frame,
    playing: player.playing,
    leaving: player.leaving,
    breath: player.breath,
    wrong: player.wrong?.id ?? null,
  });
  const color = (token: string) => getComputedStyle(host).getPropertyValue(token).trim();
  let player: ExercisePlayer;
  try {
    player = new ExercisePlayer(canvas, {
      data: "/data",
      accent: color("--viewer-working"),
      stretched: color("--viewer-stretched"),
      background: color("--viewer-bg"),
      onChange: () => {
        state = read();
        listeners.forEach((listener) => listener());
      },
    });
  } catch (error) {
    canvas.remove();
    throw error;
  }
  let state = read();

  let onScreen = true;
  const update = () => player.setActive(onScreen && document.visibilityState === "visible");
  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)!.isIntersecting;
    update();
  });
  observer.observe(host);
  document.addEventListener("visibilitychange", update);
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    player,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    state: () => state,
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", update);
      observer.disconnect();
      listeners.clear();
      player.dispose();
      canvas.remove();
    },
  };
}
