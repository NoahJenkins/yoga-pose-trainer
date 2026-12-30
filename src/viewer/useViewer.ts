import { useRef, useState } from "react";
import { PREVIEW } from "../content/load";
import type { Pose } from "../content/schema";
import { saveSettings, useReducedMotion, useSettings } from "../settings";
import { availableClips, bodyMedia, clipRecord, heldKeyframe, playable, type Body, type ClipChoice } from "./clips";

export type ViewerMode = "none" | "stills" | "error" | "3d";

/** What the viewer shows. The pose page keeps it, because its text sections also have buttons for it. */
export function useViewer(pose: Pose) {
  const { body } = useSettings();
  const reduced = useReducedMotion();
  const panel = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);
  const [chosenClip, setClip] = useState<ClipChoice>("default");
  const [mistakeId, setMistakeId] = useState<string | null>(null);
  /** The keyframe asked for last. A new object each time, so that asking twice works. */
  const [step, setStep] = useState<{ index: number } | null>(null);

  const all = availableClips(pose, body, PREVIEW);
  const media = bodyMedia(pose, body);
  // Precedence of docs/design/ux.md §5.8.
  const mode: ViewerMode = !playable(media, PREVIEW) ? "none" : reduced ? "stills" : failed ? "error" : "3d";
  // Without motion, a wrong form or modification needs its own picture.
  const clips = {
    mirrored: mode === "3d" && all.mirrored,
    modifications: mode === "3d" ? all.modifications : mode === "stills" ? all.modifications.filter((m) => m.stillUrl) : [],
    mistakes: mode === "3d" ? all.mistakes : mode === "stills" ? all.mistakes.filter((m) => m[body].stillUrl) : [],
  };
  const isAvailable =
    chosenClip === "mirrored" ? clips.mirrored : clips.modifications.some((m) => m.modificationIndex === chosenClip);
  const clip = isAvailable ? chosenClip : "default";
  const mistake = clips.mistakes.find(({ id }) => id === mistakeId) ?? null;

  /** Brings the picture, and with it the warning of a wrong form, into view. */
  const show = () => {
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight / 3) panel.current?.scrollIntoView({ block: "start" });
  };
  return {
    panel,
    body,
    media,
    mode,
    clips,
    /** Whether the other body can be chosen from here. */
    canSwitchBody:
      mode === "3d" || mode === "stills" ||
      (mode === "none" && playable(bodyMedia(pose, body === "male" ? "female" : "male"), PREVIEW)),
    clip,
    record: clipRecord(pose, body, clip),
    mistake,
    step,
    stillIndex: step?.index ?? heldKeyframe(pose),
    fail: () => setFailed(true),
    chooseBody(next: Body) {
      if (next === body) return;
      saveSettings({ body: next });
      setClip("default");
      setMistakeId(null);
      setStep(null);
    },
    /** Wrong forms belong to the default clip, so any other clip shows the correct form. */
    chooseClip(next: ClipChoice) {
      setClip(next);
      setMistakeId(null);
      setStep(null);
      show();
    },
    chooseMistake(id: string | null) {
      setClip("default");
      setMistakeId(id);
      setStep(null);
      if (id) show();
    },
    showStep(index: number) {
      // A wrong form has one still picture. In 3D it has every frame, so it stays.
      if (mode === "stills") setMistakeId(null);
      setStep({ index });
      show();
    },
  };
}
export type Viewer = ReturnType<typeof useViewer>;
