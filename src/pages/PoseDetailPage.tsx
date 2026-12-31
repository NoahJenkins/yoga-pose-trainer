import { ArrowLeft, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import type { Pose, SafetyContent } from "../content/schema";
import { Page } from "../Page";
import { CautionBadges } from "../poses/CautionBadges";
import { usePoseContent } from "../poses/content";
import { categoryLabel, CAUTION_BADGES, DIFFICULTY_LABELS, DIFFICULTY_NOTE } from "../poses/labels";
import { PoseImage } from "../poses/PoseImage";
import { MasteryBadge, nextDue } from "../progress/Mastery";
import { cardFor, isNew, isSuspended, setSuspended } from "../progress/progress";
import { addRecentPose } from "../recent";
import { SafetyNote } from "../Safety";
import { logPosePractice, updateProgress, useProgress } from "../storage";
import { useScreen } from "../useScreen";
import { PoseViewer } from "../viewer/PoseViewer";
import { useViewer } from "../viewer/useViewer";

/** Where someone came from: the library with its filters, the progress page, or a study session, and how many steps back it is. */
interface CameFrom {
  from: string;
  depth: number;
}

export function PoseDetailPage() {
  const { poses, safety } = usePoseContent();
  const { poseId } = useParams();
  const pose = poses.find(({ id }) => id === poseId);
  if (!pose) {
    return (
      <Page heading="We couldn't find that pose." title="Pose not found" className="narrow">
        <div className="actions">
          <Link to="/poses" className="button">
            Back to poses
          </Link>
        </div>
      </Page>
    );
  }
  return <PoseDetail key={pose.id} pose={pose} poses={poses} safety={safety} />;
}

function PoseDetail({ pose, poses, safety }: { pose: Pose; poses: Pose[]; safety: SafetyContent }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useScreen(pose.name, heading);
  const viewer = useViewer(pose);
  useEffect(() => addRecentPose(pose.id), [pose.id]);
  const linked = (ids: string[]) => ids.flatMap((id) => poses.find((other) => other.id === id) ?? []);

  return (
    <div className="page">
      <BackLink />
      <div className="pose-columns">
        <div className="pose-visual">
          <PoseViewer pose={pose} viewer={viewer} />
          <SafetyNote />
          <CautionBadges pose={pose} />
        </div>

        <div className="pose-text">
          <div className="pose-title">
            <h1 ref={heading} tabIndex={-1}>
              {pose.name}
            </h1>
            <p lang="sa-Latn" className="sanskrit">
              {pose.sanskritName}
            </p>
            <div className="chips">
              {pose.categories.map((category) => (
                <span key={category} className="chip">
                  {categoryLabel(category)}
                </span>
              ))}
              <span className="chip">{DIFFICULTY_LABELS[pose.difficulty]}</span>
            </div>
            <p className="note">{DIFFICULTY_NOTE}</p>
            <p>{pose.summary}</p>
          </div>

          <Practice poseId={pose.id} />

          <Section title="Cues" startOpen>
            <TextList items={pose.cues} />
          </Section>
          <Section title="Common mistakes">
            <ul>
              {pose.commonMistakes.map((mistake, i) => (
                <li key={mistake}>
                  {mistake}
                  {pose.mistakeVariants
                    .filter(({ mistakeIndex }) => mistakeIndex === i)
                    .map(({ id, correction }) => (
                      <div key={id}>
                        <p className="muted">Correction: {correction}</p>
                        {viewer.clips.mistakes.some((variant) => variant.id === id) && (
                          <button type="button" className="link link-button" onClick={() => viewer.chooseMistake(id)}>
                            Show wrong form
                          </button>
                        )}
                      </div>
                    ))}
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Modifications">
            <ul>
              {pose.modifications.map(({ text }, i) => {
                const clip = viewer.clips.modifications.find(({ modificationIndex }) => modificationIndex === i);
                return (
                  <li key={text}>
                    {text}
                    {clip && (
                      <div>
                        <button
                          type="button"
                          className="link link-button"
                          onClick={() => viewer.chooseClip(viewer.clip === i ? "default" : i)}
                        >
                          {viewer.clip === i
                            ? "Back to default pose"
                            : `View ${clip.props?.length ? `with ${clip.props.join(", ")}` : "modification"}`}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
          <section className="card caution-card">
            <h2>
              <TriangleAlert size={24} strokeWidth={1.75} aria-hidden />
              Contraindications
            </h2>
            <TextList items={pose.cautions} />
          </section>
          <RelatedPoses title="Easier variations" poses={linked(pose.easier)} />
          <RelatedPoses title="Harder variations" caption="Optional progression" poses={linked(pose.harder)} />
          <Section title="Keyframes">
            <ol>
              {pose.steps.map((step, i) => (
                <li key={step}>
                  {viewer.mode === "3d" || viewer.mode === "stills" ? (
                    <button type="button" className="link step" onClick={() => viewer.showStep(i)}>
                      <Step seconds={pose.media.keyframes[i]!.durationSec} text={step} />
                    </button>
                  ) : (
                    <Step seconds={pose.media.keyframes[i]!.durationSec} text={step} />
                  )}
                </li>
              ))}
            </ol>
          </Section>
          {pose.cautionFlags.length > 0 && (
            <Section title="Caution flags">
              <dl>
                {pose.cautionFlags.map((flag) => (
                  <div key={flag}>
                    <dt>{CAUTION_BADGES[flag]}</dt>
                    <dd>{safety.cautionFlags[flag]}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          <Section title="Benefits">
            <TextList items={pose.benefits} />
          </Section>
        </div>
      </div>
      <SafetyNote />
    </div>
  );
}

function Step({ seconds, text }: { seconds: number; text: string }) {
  return (
    <>
      <span className="strong">{seconds === 1 ? "1 second" : `${seconds} seconds`}</span> · {text}
    </>
  );
}

const BACK_LABELS = { "/study": "Back to study", "/progress": "Back to progress" };

function BackLink() {
  const origin = useLocation().state as CameFrom | null;
  const navigate = useNavigate();
  function goBack(event: MouseEvent) {
    if (!origin || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Going back in the history, unlike a new visit, also restores the scroll position.
    event.preventDefault();
    void navigate(-origin.depth);
  }
  return (
    <Link to={origin?.from ?? "/poses"} className="back" onClick={goBack}>
      <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
      {Object.entries(BACK_LABELS).find(([path]) => origin?.from.startsWith(path))?.[1] ?? "Back to poses"}
    </Link>
  );
}

function Practice({ poseId }: { poseId: string }) {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const progress = useProgress();
  const suspended = progress && isSuspended(progress, poseId);
  const now = new Date();
  const card = progress && cardFor(progress, poseId, now);
  async function save(change: () => Promise<boolean>, done: string) {
    setSaving(true);
    setMessage((await change()) ? done : "Couldn't save that on this device.");
    setSaving(false);
  }
  const log = () => save(logPosePractice, "Practice saved.");
  const toggle = () =>
    save(
      () => updateProgress((data) => setSuspended(data, poseId, !suspended, new Date())),
      suspended ? "Reviews of this pose are on again." : "This pose stays out of your reviews until you resume it.",
    );
  return (
    <div className="card practice">
      <p className="mastery-strip">
        <MasteryBadge card={card} />
        {card && !isNew(card) && <span className="muted">· {nextDue(card, now, "next review ")}</span>}
      </p>
      <div className="actions">
        <Link to={`/study?pose=${poseId}`} className="button">
          Study this pose
        </Link>
        <button type="button" className="button button-secondary" aria-disabled={saving} onClick={() => !saving && void log()}>
          Log practice
        </button>
        <button
          type="button"
          className="button button-ghost"
          aria-disabled={saving || !progress}
          onClick={() => !saving && progress && void toggle()}
        >
          {suspended ? "Resume reviews" : "Suspend from reviews"}
        </button>
      </div>
      <div>
        <p className="note">
          Modified and resting versions count. If you need to stop because of pain, your practice still counts.
        </p>
        <p role="status" className="strong">
          {message}
        </p>
      </div>
    </div>
  );
}

function TextList({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const wide = window.matchMedia("(min-width: 1024px)");
function onWideChange(listener: () => void) {
  wide.addEventListener("change", listener);
  return () => wide.removeEventListener("change", listener);
}

/** Collapsible in the one-column layout, always open in two columns. */
function Section({ title, startOpen, children }: { title: string; startOpen?: boolean; children: ReactNode }) {
  const isWide = useSyncExternalStore(onWideChange, () => wide.matches);
  if (isWide) {
    return (
      <section className="card">
        <h2>{title}</h2>
        {children}
      </section>
    );
  }
  return (
    <details className="card" open={startOpen}>
      <summary>
        <h2>{title}</h2>
      </summary>
      {children}
    </details>
  );
}

function RelatedPoses({ title, caption, poses }: { title: string; caption?: string; poses: Pose[] }) {
  const origin = useLocation().state as CameFrom | null;
  if (poses.length === 0) return null;
  return (
    <section>
      <div className="related-title">
        <h2>{title}</h2>
        {caption && <p className="note">{caption}</p>}
      </div>
      <ul className="related">
        {poses.map((pose) => (
          <li key={pose.id}>
            <Link to={`/poses/${pose.id}`} state={origin && { ...origin, depth: origin.depth + 1 }} className="pose-tile">
              <PoseImage pose={pose} kind="thumbnail" />
              <span className="strong">{pose.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
