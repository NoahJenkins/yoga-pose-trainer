import { Check, ChevronLeft, ChevronRight, CircleDashed, CircleDot, Pause, Play, RotateCcw, TriangleAlert } from "lucide-react";
import {
  useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode,
} from "react";
import { PREVIEW } from "../content/load";
import type { Pose } from "../content/schema";
import { PoseImage } from "../poses/PoseImage";
import { clipId, keyframeFrame } from "./clips";
import type { Stage } from "./stage";
import type { Viewer, ViewerMode } from "./useViewer";

export const WRONG_FORM = "Don't do this — wrong form";
type View = "working" | "stretched";
type Muscle = { view: View; name: string };

const NOTES: Record<ViewerMode, string | null> = {
  none: "Animation coming later. Showing a still image.",
  error: "3D view unavailable. Showing a still image.",
  stills: "Reduced motion: showing still frames.",
  "3d": null,
};

interface PoseViewerProps {
  pose: Pose;
  viewer: Viewer;
}

/** A pose in 3D, or its still pictures. docs/design/ux.md §5.3 and §5.8 describe every state. */
export function PoseViewer({ pose, viewer }: PoseViewerProps) {
  const { mode, body, media, mistake, clip } = viewer;
  const [view, setView] = useState<View>("working");
  const [pinned, setPinned] = useState<Muscle | null>(null);
  const [hovered, setHovered] = useState<Muscle | null>(null);
  const [focused, setFocused] = useState<Muscle | null>(null);
  const muscle = focused ?? hovered ?? pinned;
  const legendId = useId();
  const note = NOTES[mode];
  const interactive = mode === "3d" || mode === "stills";

  const keepFor = (muscle: Muscle) => ({
    pinned: pinned?.view === muscle.view && pinned.name === muscle.name,
    onHover: (on: boolean) => setHovered(on ? muscle : null),
    onFocus: (on: boolean) => setFocused(on ? muscle : null),
    onPin: () => setPinned((now) => (now?.view === muscle.view && now.name === muscle.name ? null : muscle)),
  });

  const status = (mistake?.[body] ?? viewer.record)?.animationStatus;
  const legend = <Legend pose={pose} view={view} muscle={muscle} id={legendId} />;
  return (
    <>
      <section className="viewer" aria-label="Pose viewer" ref={viewer.panel}>
        {viewer.canSwitchBody && (
          <div className="viewer-row viewer-top">
            <BodyToggle viewer={viewer} />
          </div>
        )}
        {mode === "3d" ? (
          <Player pose={pose} viewer={viewer} view={view} muscle={muscle} legend={legend} />
        ) : mode === "stills" ? (
          <Stills pose={pose} viewer={viewer} legend={legend} />
        ) : (
          <>
            <PoseImage key={body} pose={pose} kind="poster" media={media} />
            <WrittenMuscles pose={pose} />
          </>
        )}
        {/* Also next to the still picture when 3D fails, because it shows the same props. */}
        {mode !== "none" && viewer.record?.note && <p className="viewer-caption strong">{viewer.record.note}</p>}
        {interactive && (
          <div className="viewer-controls">
            {!mistake && (
              <>
                <Segments
                  label="Muscles"
                  options={[["working", "Working muscles"], ["stretched", "Stretched muscles"]]}
                  value={view}
                  onChange={(next) => {
                    setView(next);
                    setPinned(null);
                  }}
                />
                <MuscleTags pose={pose} view={view} legendId={legendId} tag={(name) => keepFor({ view, name })} />
              </>
            )}
            <FormControls viewer={viewer} />
            {viewer.clips.mirrored && !mistake && (
              <Segments
                label="Side"
                options={[["default", "Right side"], ["mirrored", "Left side"]]}
                value={clip === "mirrored" ? "mirrored" : "default"}
                onChange={viewer.chooseClip}
              />
            )}
            {typeof clip === "number" && (
              <button type="button" className="button button-secondary" onClick={() => viewer.chooseClip("default")}>
                Back to default pose
              </button>
            )}
          </div>
        )}
        {/* Says the warning once. The visible warning stays for as long as the wrong form shows. */}
        <p role="status" className="visually-hidden">
          {mistake && `${WRONG_FORM}. Mistake: ${mistake.label}. Correction: ${mistake.correction}`}
        </p>
      </section>
      {PREVIEW && interactive && (
        <p className="caption strong">Preview only, not for learners. Review status of this clip: {status}.</p>
      )}
      {note && <p className="caption">{note}</p>}
    </>
  );
}

const BodyToggle = ({ viewer }: { viewer: Viewer }) => (
  <Segments
    label="Body"
    options={[["male", "Male"], ["female", "Female"]]}
    value={viewer.body}
    onChange={viewer.chooseBody}
  />
);

/**
 * The picture on a flash card: the correct form in its breathing hold, or a still, without controls. It never names the
 * pose. docs/design/ux.md §5.4 and §5.8
 */
export function CardViewer({ pose, viewer, show3d, onTap }: PoseViewerProps & { show3d: boolean; onTap?: () => void }) {
  const { body, media } = viewer;
  const mode = show3d || viewer.mode === "none" || viewer.mode === "stills" ? viewer.mode : "off";
  const legendId = useId();
  const down = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="card-visual">
      <div className="viewer">
        {viewer.canSwitchBody && (
          <div className="viewer-row viewer-top">
            <BodyToggle viewer={viewer} />
          </div>
        )}
        {/* A shortcut for pointers. The "Show answer" button does the same for everyone. */}
        <div
          className={onTap && "card-tap"}
          onPointerDown={({ clientX: x, clientY: y }) => (down.current = { x, y })}
          onClick={({ clientX, clientY }) => {
            const { x, y } = down.current ?? { x: clientX, y: clientY };
            // A longer drag turned the 3D view.
            if (Math.hypot(clientX - x, clientY - y) <= 8) onTap?.();
          }}
        >
          {mode === "3d" ? (
            <Player
              display
              pose={pose}
              viewer={viewer}
              view="working"
              muscle={null}
              legend={<Legend pose={pose} view="working" muscle={null} id={legendId} />}
            />
          ) : (
            <PoseImage key={body} pose={pose} kind="poster" media={media} describe />
          )}
        </div>
      </div>
      {(mode === "none" || mode === "error") && <p className="caption">{NOTES[mode]}</p>}
    </div>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** docs/design/ux.md §10.5 */
function altText(pose: Pose, mistake: Viewer["mistake"]) {
  if (!mistake) return pose.altText;
  return `${WRONG_FORM}. ${mistake.correction} ${pose.commonMistakes[mistake.mistakeIndex]}`;
}

/** Shows a choice of a few options, of which one is always on. */
function Segments<Value extends string>(props: {
  label: string;
  options: [Value, string][];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={props.label} className="segments">
      {props.options.map(([value, text]) => (
        <button key={value} type="button" aria-pressed={value === props.value} onClick={() => props.onChange(value)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function WrittenMuscles({ pose }: { pose: Pose }) {
  const lists = [
    ["Working muscles", pose.targetMuscles.working],
    ["Stretched muscles", pose.targetMuscles.stretched],
  ] as const;
  if (lists.every(([, muscles]) => muscles.length === 0)) return null;
  return (
    <dl>
      {lists.map(
        ([label, muscles]) =>
          muscles.length > 0 && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{muscles.map(({ name }) => name).join(", ")}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

/** What to say when a pose has no muscles for a view. */
const noMuscles = (pose: Pose, view: View) =>
  view === "stretched" && pose.targetMuscles.working.length > 0 ? "No primary stretch" : "Resting pose";

/** Names what is colored in the picture, so that color is never the only sign. */
function Legend({ pose, view, muscle, id }: { pose: Pose; view: View; muscle: Muscle | null; id: string }) {
  const shown = muscle?.view ?? view;
  const names = pose.targetMuscles[shown].map(({ name }) => name).join(", ");
  return (
    <p className="legend" id={id}>
      {names && <span className={`swatch swatch-${shown}`} aria-hidden />}
      {muscle ? (
        <span>
          {capitalize(muscle.view)}: {muscle.name}
        </span>
      ) : names ? (
        <span>
          <strong>{capitalize(shown)} muscles</strong> {names}
        </span>
      ) : (
        <span>{noMuscles(pose, view)}</span>
      )}
    </p>
  );
}

interface TagProps {
  pinned: boolean;
  onHover: (on: boolean) => void;
  onFocus: (on: boolean) => void;
  onPin: () => void;
}

function MuscleTags(props: { pose: Pose; view: View; legendId: string; tag: (name: string) => TagProps }) {
  const { pose, view } = props;
  const muscles = pose.targetMuscles[view];
  if (muscles.length === 0) return <p className="note">{noMuscles(pose, view)}</p>;
  const Icon = view === "working" ? CircleDot : CircleDashed;
  return (
    <div className="tags" role="group" aria-label={view === "working" ? "Working muscle tags" : "Stretched muscle tags"}>
      {muscles.map(({ name }) => {
        const { pinned, onHover, onFocus, onPin } = props.tag(name);
        return (
          <button
            // Another view needs new buttons, because a removed button does not report that the pointer left.
            key={`${view} ${name}`}
            type="button"
            aria-label={`${name}, ${view} muscle`}
            aria-describedby={props.legendId}
            aria-pressed={pinned}
            onPointerEnter={(event) => event.pointerType === "mouse" && onHover(true)}
            onPointerLeave={() => onHover(false)}
            // A click also moves focus, but only keyboard focus highlights by itself.
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && onFocus(true)}
            onBlur={() => onFocus(false)}
            onClick={onPin}
          >
            <Icon size={16} strokeWidth={2} aria-hidden />
            {name}
          </button>
        );
      })}
    </div>
  );
}

function FormControls({ viewer }: { viewer: Viewer }) {
  const { clips, mistake, clip } = viewer;
  if (clips.mistakes.length === 0 || clip !== "default") return null;
  return (
    <>
      <Segments
        label="Form"
        options={[["correct", "Correct form"], ["wrong", "Wrong form"]]}
        value={mistake ? "wrong" : "correct"}
        onChange={(form) => {
          if (form === "correct") viewer.chooseMistake(null);
          else if (!mistake) viewer.chooseMistake(clips.mistakes[0]!.id);
        }}
      />
      {mistake && (
        <>
          <div className="tags" role="group" aria-label="Mistakes">
            {clips.mistakes.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={id === mistake.id} onClick={() => viewer.chooseMistake(id)}>
                {id === mistake.id && <Check size={16} strokeWidth={2} aria-hidden />}
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="button button-secondary" onClick={() => viewer.chooseMistake(null)}>
            Back to correct form
          </button>
        </>
      )}
    </>
  );
}

function Warning({ mistake }: { mistake: NonNullable<Viewer["mistake"]> }) {
  return (
    <div className="wrong-form">
      <p className="strong">
        <TriangleAlert size={20} strokeWidth={2} aria-hidden />
        {WRONG_FORM}
      </p>
      <p>
        <strong>Mistake:</strong> {mistake.label}
      </p>
      <p>
        <strong>Correction:</strong> {mistake.correction}
      </p>
    </div>
  );
}

/** What to call the regions whose name does not say enough. */
const AREAS: Record<string, string> = { ribs: "lower ribs and lower back" };

function StressedArea({ region }: { region: string }) {
  return (
    <p className="legend">
      <span className="swatch swatch-working" aria-hidden />
      <span>Stressed area: {AREAS[region] ?? region}</span>
    </p>
  );
}

function Props({ props }: { props: readonly string[] | undefined }) {
  return props?.length ? <p className="viewer-caption">Props: {props.map(capitalize).join(", ")}</p> : null;
}

const stepLabel = (pose: Pose, index: number) => `Step ${index + 1} of ${pose.steps.length}: ${pose.steps[index]}`;

/** Still pictures for people who prefer less motion. */
function Stills({ pose, viewer, legend }: { pose: Pose; viewer: Viewer; legend: ReactNode }) {
  const { media, body, mistake, clip, stillIndex: index } = viewer;
  const modification = viewer.clips.modifications.find(({ modificationIndex }) => modificationIndex === clip);
  const url = mistake ? mistake[body].stillUrl : modification ? modification.stillUrl : media.keyframeStillUrls?.[index];
  const steps = !mistake && !modification;
  const last = pose.steps.length - 1;
  return (
    <div
      onKeyDown={(event) => {
        if (!steps || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "," && index > 0) viewer.showStep(index - 1);
        if (event.key === "." && index < last) viewer.showStep(index + 1);
      }}
    >
      <div className="stage">
        <PoseImage key={url ?? body} pose={pose} kind="poster" media={media} url={url} alt={altText(pose, mistake)} />
        <div className="stage-top">
          {mistake ? (
            <>
              <Warning mistake={mistake} />
              <StressedArea region={mistake.region} />
            </>
          ) : (
            legend
          )}
        </div>
      </div>
      <Props props={modification ? modification.props : media.props} />
      {steps && (
        <div className="viewer-controls">
          <div className="viewer-row">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous step"
              aria-disabled={index === 0}
              onClick={() => index > 0 && viewer.showStep(index - 1)}
            >
              <ChevronLeft size={24} aria-hidden />
            </button>
            <span className="frame-count">
              Keyframe {index + 1} of {pose.steps.length}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="Next step"
              aria-disabled={index === last}
              onClick={() => index < last && viewer.showStep(index + 1)}
            >
              <ChevronRight size={24} aria-hidden />
            </button>
          </div>
          <p className="note" aria-live="polite">
            {stepLabel(pose, index)}
          </p>
        </div>
      )}
    </div>
  );
}

interface PlayerProps {
  pose: Pose;
  viewer: Viewer;
  /** On a flash card: only the breathing hold and its breath label, without controls. */
  display?: boolean;
  view: View;
  muscle: Muscle | null;
  legend: ReactNode;
}

/** The 3D view and its playback controls. Three.js loads only when this shows. */
function Player({ pose, viewer, display = false, view, muscle, legend }: PlayerProps) {
  const start = display ? "hold" : "enter";
  const { body, media, mistake, clip, fail } = viewer;
  const { chooseMistake } = viewer;
  const record = viewer.record!;
  const url = record.animationUrl!;
  const host = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  /** The clip that is on the canvas now. */
  const [loaded, setLoaded] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [speed, setSpeed] = useState(1);
  const ready = stage !== null && loaded === url;
  // The effects below must not run again for a new function.
  const latest = useRef({ fail, chooseMistake });
  useEffect(() => {
    latest.current = { fail, chooseMistake };
  });

  useEffect(() => {
    let stage: Stage | undefined;
    let gone = false;
    import("./stage")
      .then(({ createStage }) => {
        if (gone) return;
        stage = createStage(host.current!, () => latest.current.fail());
        setStage(stage);
      })
      .catch(() => !gone && latest.current.fail());
    return () => {
      gone = true;
      stage?.dispose();
      setStage(null);
      setLoaded(null);
    };
  }, []);

  useEffect(() => {
    if (!stage) return;
    let gone = false;
    stage.player
      .load(clipId(url), body, start)
      .then((shown) => shown && !gone && setLoaded(url))
      .catch(() => !gone && latest.current.fail());
    return () => {
      gone = true;
    };
  }, [stage, url, body, start]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setSlow(true), 10_000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const shown = muscle?.view ?? view;
    const muscles = pose.targetMuscles[shown];
    stage.player.highlight({ [shown]: muscle ? muscles.filter(({ name }) => name === muscle.name) : muscles });
  }, [ready, stage, pose, view, muscle]);

  const wrongId = mistake?.id;
  const wrongUrl = mistake?.[body].animationUrl;
  const region = mistake?.region;
  useEffect(() => {
    if (!ready) return;
    if (!wrongId || !wrongUrl || !region) return stage.player.compare(null);
    let gone = false;
    stage.player
      .addForm(wrongId, clipId(wrongUrl), body)
      .then(() => !gone && stage.player.compare({ id: wrongId, region }))
      .catch(() => !gone && latest.current.fail());
    return () => {
      gone = true;
    };
  }, [ready, stage, body, wrongId, wrongUrl, region]);

  useEffect(() => {
    if (stage) stage.player.speed = speed;
  }, [stage, speed]);

  const { step } = viewer;
  useEffect(() => {
    if (!ready || !step) return;
    stage.player.pause();
    stage.player.seek(keyframeFrame(pose, record, step.index));
  }, [ready, stage, step, pose, record]);

  /** The keyframe before or after the current frame. */
  function stepBy(direction: 1 | -1) {
    if (!ready) return;
    const { frame } = stage.state();
    const others = pose.steps
      .map((_, index) => ({ index, at: keyframeFrame(pose, record, index) }))
      .filter(({ at }) => (direction === 1 ? at > frame : at < frame));
    const next = direction === 1 ? others[0] : others.at(-1);
    if (next) viewer.showStep(next.index);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!ready || event.ctrlKey || event.metaKey || event.altKey) return;
    const { player } = stage;
    const target = event.target as HTMLElement;
    const keys: Record<string, () => void> = {
      "+": () => player.zoom(0.9),
      "=": () => player.zoom(0.9),
      "-": () => player.zoom(1 / 0.9),
      "−": () => player.zoom(1 / 0.9),
      k: () => (player.playing ? player.pause() : player.play()),
      ",": () => stepBy(-1),
      ".": () => stepBy(1),
      "[": () => setSpeed(0.5),
      "]": () => setSpeed(1),
      "0": () => player.resetView(),
      r: () => player.resetView(),
      // Buttons and the scrubber use these keys themselves.
      ...(!target.matches("button, input") && {
        ArrowLeft: () => player.orbit(-15, 0),
        ArrowRight: () => player.orbit(15, 0),
        ArrowUp: () => player.orbit(0, 15),
        ArrowDown: () => player.orbit(0, -15),
        " ": () => (player.playing ? player.pause() : player.play()),
      }),
    };
    const action = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  const picture = <div role="img" aria-label={altText(pose, mistake)} ref={host} className="stage-canvas" />;
  const poster = !ready && <PoseImage key={body} pose={pose} kind="poster" media={media} alt="" />;
  const loading = <p className="viewer-pill">{slow ? "Taking a while. You can keep reading." : "Loading 3D…"}</p>;
  if (display) {
    return (
      <>
        <div className="stage">
          {picture}
          {poster}
          <div className="stage-top">{legend}</div>
          <div className="stage-bottom">{ready ? <Breath stage={stage} /> : loading}</div>
        </div>
        <Props props={record.props} />
      </>
    );
  }

  return (
    <div onKeyDown={onKeyDown}>
      <div className="stage">
        <div
          className="stage-view"
          tabIndex={0}
          role="group"
          aria-label="3D view. Arrow keys turn it, plus and minus zoom, K plays or pauses, R resets the view."
        >
          {picture}
        </div>
        {poster}
        <Overlay stage={ready ? stage : null} mistakes={pose.mistakeVariants} mistake={mistake} legend={legend} />
        <div className="stage-bottom">
          {ready ? <Breath stage={stage} /> : loading}
          {ready && (
            <button type="button" className="viewer-pill" onClick={() => stage.player.resetView()}>
              <RotateCcw size={16} aria-hidden />
              Reset view
            </button>
          )}
        </div>
      </div>
      <p className="viewer-caption">Drag to rotate · Pinch to zoom</p>
      <Props props={record.props} />
      {ready && (
        <div className="viewer-controls">
          <Playback
            key={url}
            stage={stage}
            ticks={pose.steps.map((_, index) => keyframeFrame(pose, record, index))}
            clips={record.clips!}
            onStep={stepBy}
          >
            <Segments
              label="Playback speed"
              options={[["1", "1×"], ["0.5", "0.5×"]]}
              value={String(speed) as "1" | "0.5"}
              onChange={(value) => setSpeed(Number(value))}
            />
          </Playback>
        </div>
      )}
      <p className="visually-hidden" aria-live="polite">
        {step && clip === "default" && stepLabel(pose, step.index)}
      </p>
    </div>
  );
}

/** The legend, or the warning for as long as any of a wrong form shows. */
function Overlay(props: { stage: Stage | null; mistakes: Pose["mistakeVariants"]; mistake: Viewer["mistake"]; legend: ReactNode }) {
  const showing = useSyncExternalStore(
    props.stage?.subscribe ?? (() => () => {}),
    () => props.stage?.state().wrong ?? null,
  );
  const mistake = props.mistake ?? props.mistakes.find(({ id }) => id === showing);
  if (!mistake) return <div className="stage-top">{props.legend}</div>;
  return (
    <div className="stage-top">
      <Warning mistake={mistake} />
      <StressedArea region={mistake.region} />
    </div>
  );
}

function Breath({ stage }: { stage: Stage }) {
  const breath = useSyncExternalStore(stage.subscribe, () => stage.state().breath);
  return <p className="viewer-pill breath">{breath && capitalize(breath)}</p>;
}

interface PlaybackProps {
  stage: Stage;
  /** The frame of every keyframe. */
  ticks: number[];
  clips: NonNullable<Pose["media"]["clips"]>;
  onStep: (direction: 1 | -1) => void;
  children: ReactNode;
}

function Playback({ stage, ticks, clips, onStep, children }: PlaybackProps) {
  const { player } = stage;
  const { frame, playing, leaving } = useSyncExternalStore(stage.subscribe, stage.state);
  /** Whether to play on when the learner lets go of the scrubber. */
  const resume = useRef(false);
  // The timeline has the entrance and one breath of the hold. The exit is a separate, slow movement.
  const [first, last] = leaving && clips.exit ? [clips.exit.startFrame, clips.exit.endFrame] : [0, clips.hold.endFrame];
  const [current, total] = [frame - first + 1, last - first + 1];

  function scrub(to: number) {
    if (player.playing) {
      resume.current = true;
      player.pause();
    }
    player.seek(to);
  }
  function release() {
    if (resume.current) player.play();
    resume.current = false;
  }

  return (
    <>
      <div className="scrubber">
        <input
          type="range"
          aria-label="Animation timeline"
          aria-valuetext={`Frame ${current} of ${total}`}
          min={first}
          max={last}
          value={frame}
          onChange={(event) => scrub(Number(event.target.value))}
          onPointerUp={release}
          onPointerCancel={release}
          onKeyUp={release}
          onBlur={release}
        />
        {ticks
          .filter((tick) => tick >= first && tick <= last)
          .map((tick) => (
            <i key={tick} style={{ "--at": (tick - first) / (last - first) } as CSSProperties} aria-hidden />
          ))}
      </div>
      <div className="viewer-row">
        <button
          type="button"
          className="icon-button icon-button-primary"
          aria-label={playing ? "Pause animation" : "Play animation"}
          onClick={() => (playing ? player.pause() : player.play())}
        >
          {playing ? <Pause size={22} aria-hidden /> : <Play size={22} aria-hidden />}
        </button>
        <button type="button" className="icon-button" aria-label="Replay" onClick={() => player.replay()}>
          <RotateCcw size={20} aria-hidden />
        </button>
        <button type="button" className="icon-button" aria-label="Previous step" onClick={() => onStep(-1)}>
          <ChevronLeft size={24} aria-hidden />
        </button>
        <button type="button" className="icon-button" aria-label="Next step" onClick={() => onStep(1)}>
          <ChevronRight size={24} aria-hidden />
        </button>
        <span className="frame-count">
          {leaving ? "Exit frame" : "Frame"} {current} / {total}
        </span>
        {children}
      </div>
    </>
  );
}
