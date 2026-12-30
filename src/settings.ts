import { useSyncExternalStore } from "react";

/** docs/design/ux.md §15.2. The other settings come with the settings screen. */
export interface Settings {
  motion: "system" | "reduce" | "animate";
  body: "male" | "female";
}

const KEY = "ypt.settings";
const listeners = new Set<() => void>();
let settings: Settings | undefined;

function stored(): object {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof value === "object" && value ? value : {};
  } catch {
    return {};
  }
}

function read(): Settings {
  if (!settings) {
    const { motion, body } = stored() as Partial<Settings>;
    settings = {
      motion: motion === "reduce" || motion === "animate" ? motion : "system",
      body: body === "female" ? "female" : "male",
    };
  }
  return settings;
}

export function saveSettings(change: Partial<Settings>) {
  settings = { ...read(), ...change };
  try {
    // Keeps settings that this version does not know.
    localStorage.setItem(KEY, JSON.stringify({ ...stored(), ...settings }));
  } catch {
    // The choice still lasts for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSettings = () => useSyncExternalStore(subscribe, read);

const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function onMotionChange(listener: () => void) {
  lessMotion.addEventListener("change", listener);
  return () => lessMotion.removeEventListener("change", listener);
}

/** Whether to show still images instead of animation: the setting, or else what the system says. */
export function useReducedMotion(): boolean {
  const { motion } = useSettings();
  const system = useSyncExternalStore(onMotionChange, () => lessMotion.matches);
  return motion === "reduce" || (motion === "system" && system);
}
