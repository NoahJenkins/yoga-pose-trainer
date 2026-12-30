import { Check, TriangleAlert, Undo2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import type { Pose } from "../content/schema";
import { Dialog } from "../Dialog";
import { Page } from "../Page";
import { CautionBadges } from "../poses/CautionBadges";
import { usePoseContent } from "../poses/content";
import { categoryLabel, DIFFICULTY_LABELS, DIFFICULTY_NOTE } from "../poses/labels";
import { localDate, relativeTime } from "../progress/dates";
import { addPractice, cardFor, nextReview, rate, streaks, undoRating } from "../progress/progress";
import { EMPTY, GRADES, type Grade, type ProgressData } from "../progress/schema";
import { preview, sm2, type Interval } from "../progress/scheduler";
import { poseCount, Streak } from "../progress/Streak";
import { SafetyNote } from "../Safety";
import { saveSettings, useReducedMotion, useSettings } from "../settings";
import { updateProgress, useOnlyMemory, useProgress } from "../storage";
import {
  buildQueue, forgetSession, keepSession, keptSession, newLeftToday, newPoses, rateCurrent, startSession, type Deck, type DeckContent,
  type Session,
} from "../study/session";
import { useScreen } from "../useScreen";
import { CardViewer } from "../viewer/PoseViewer";
import { useViewer } from "../viewer/useViewer";

const GRADE_LABELS: Record<Grade, string> = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };
const DECKS: readonly Deck[] = ["starter", "new", "all"];

export function StudyPage() {
  const { poses } = usePoseContent();
  const progress = useProgress();
  const location = useLocation();
  const [params] = useSearchParams();
  const poseId = params.get("pose");
  if (poseId && !poses.some(({ id }) => id === poseId)) {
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
  if (!progress) return null;
  // Every visit is its own session, also when a link leads from this page to this page.
  return <Study key={location.key} progress={progress} poseId={poseId} deck={params.get("deck")} />;
}

function Study({ progress, poseId, deck: deckName }: { progress: ProgressData; poseId: string | null; deck: string | null }) {
  const { poses, safety } = usePoseContent();
  const settings = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const onlyMemory = useOnlyMemory();
  const content = { poseIds: poses.map(({ id }) => id), starter: safety.starterDeck };
  const deck = DECKS.find((name) => name === deckName) ?? "due";

  const [kept] = useState(() => keptSession(location.key));
  const [session, setSession] = useState<Session>(
    () => kept?.session ?? startSession(poseId ? [poseId] : buildQueue(deck, progress, content, settings, new Date())),
  );
  /** All progress just before the last rating, for Undo. */
  const before = useRef(kept?.before ?? EMPTY);
  const [firstSession] = useState(!settings.coachMarkSeen);
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [asking, setAsking] = useState(false);
  const shownAt = useRef(0);
  const target = useRef<HTMLHeadingElement>(null);

  const { turn, flipped, end } = session;
  const pose = poses.find(({ id }) => id === session.queue[0]);
  const active = !end && pose;
  const poseLink = pose && `/poses/${pose.id}`;
  const poseState = { from: location.pathname + location.search, depth: 1 };

  // The welcome card on Home has done its job.
  const started = session.total > 0;
  useEffect(() => {
    if (!started) return;
    const onboardedAt = new Date().toISOString();
    void updateProgress((data) => (data.meta.onboardedAt ? data : { ...data, meta: { ...data.meta, onboardedAt } }));
  }, [started]);

  useEffect(() => {
    shownAt.current = performance.now();
  }, [turn]);

  // A new card, or its other side, starts at the top. On the first card, focus stays on the page's heading.
  const firstRender = useRef(true);
  useEffect(() => {
    if (!firstRender.current || flipped) {
      window.scrollTo(0, 0);
      target.current?.focus({ preventScroll: true });
    }
    firstRender.current = false;
  }, [turn, flipped]);

  // It continues now. If someone leaves it in another way, it is over.
  useEffect(forgetSession, []);

  async function save(change: (data: ProgressData) => ProgressData) {
    const saved = await updateProgress(change);
    // In a browser that saves nothing, the banner already says so.
    if (!saved && !onlyMemory) setToast({ text: "Couldn't save that answer on this device.", undo: false });
  }

  function flip() {
    if (!active || flipped) return;
    setSession({ ...session, flipped: true });
    setAnnouncement(`${pose.name}. Rate your recall.`);
    if (!settings.coachMarkSeen) saveSettings({ coachMarkSeen: true });
  }

  function choose(grade: Grade) {
    if (!active || !flipped) return;
    const next = rateCurrent(session, grade, new Date(), Math.round(performance.now() - shownAt.current));
    const { rating } = next.undo!;
    setSession(next);
    setToast({ text: `Rated ${GRADE_LABELS[grade]}.`, undo: true });
    setAnnouncement(`Rated ${GRADE_LABELS[grade]}. ${next.end ? "Session complete." : "Next card."}`);
    void save((data) => {
      before.current = data;
      return rate(data, rating);
    });
  }

  function undo() {
    if (!session.undo) return;
    const { rating, session: previous } = session.undo;
    setSession(previous);
    setToast(null);
    setAnnouncement(`Rating undone. ${poses.find(({ id }) => id === rating.poseId)?.name}. Rate your recall.`);
    void save((data) => undoRating(data, rating, before.current));
  }

  function finish(choice: string) {
    setAsking(false);
    if (choice !== "end" && choice !== "safety") return;
    setToast(null);
    if (choice === "safety") {
      // Stopping counts as practice too, also before the first rating.
      const entry = { id: crypto.randomUUID(), date: localDate(new Date()), kind: "study", endedForSafety: true } as const;
      void updateProgress((data) => addPractice(data, entry));
    } else if (session.reviewed.length === 0) {
      void navigate(poseId ? `/poses/${poseId}` : "/");
      return;
    }
    setSession({ ...session, end: choice === "safety" ? "safety" : "early", undo: null });
  }

  const leaveForPose = () => keepSession(location.key, session, before.current);

  function onKey(event: KeyboardEvent) {
    const element = event.target as HTMLElement;
    if (event.repeat || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (element.closest?.("input, textarea, select, [contenteditable]")) return;
    const key = event.key.toLowerCase();
    const isUndo = key === "z" && !event.altKey && !event.shiftKey;
    if ((event.ctrlKey || event.metaKey || event.altKey) && !isUndo) return;
    const grade = GRADES[Number(key) - 1];

    if (isUndo) undo();
    else if (!active) return;
    else if (key === " " || key === "enter") {
      // A focused button or link does its own thing.
      if (element.closest?.("button, a")) return;
      flip();
    } else if (key === "escape") setAsking(true);
    else if (flipped && grade) choose(grade);
    else if (flipped && key === "p") {
      leaveForPose();
      void navigate(poseLink!, { state: poseState });
    } else return;
    event.preventDefault();
  }
  // Before the screen shows, so that no key gets lost.
  const latestOnKey = useRef(onKey);
  useLayoutEffect(() => {
    latestOnKey.current = onKey;
  });
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => latestOnKey.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (!started) return <NothingDue progress={progress} content={content} />;

  const toastBox = toast && (
    <Toast
      key={`toast ${turn} ${toast.text}`}
      text={toast.text}
      onUndo={toast.undo ? undo : undefined}
      onGone={() => setToast(null)}
    />
  );
  return (
    <div className={active ? "page study study-active" : "page study"}>
      {active ? (
        <ActiveHeading />
      ) : (
        <>
          {toastBox}
          <Summary session={session} progress={progress} content={content} poseId={poseId} onUndo={undo} />
        </>
      )}
      {active && (
        <>
          <div className="session-bar">
            <button type="button" className="button button-secondary" aria-label="End session" onClick={() => setAsking(true)}>
              <X size={20} strokeWidth={1.75} aria-hidden />
              <span className="wide-only">End session</span>
            </button>
            <div className="session-progress">
              <div
                role="progressbar"
                aria-label="Session progress"
                aria-valuemin={0}
                aria-valuemax={session.total}
                aria-valuenow={session.done}
                aria-valuetext={`${session.done} of ${session.total} cards`}
              >
                <i style={{ width: `${(session.done / session.total) * 100}%` }} />
              </div>
              <span aria-hidden>
                {session.done} / {session.total}
              </span>
            </div>
            <button
              type="button"
              className="button button-secondary"
              aria-label="Undo last rating"
              disabled={!session.undo}
              onClick={undo}
            >
              <Undo2 size={20} strokeWidth={1.75} aria-hidden />
              Undo <Key name="Z" />
            </button>
          </div>
          {toastBox}
          {firstSession && turn === 0 && !flipped && (
            <p className="coach-mark">
              Try to name the pose, then tap the card to reveal. On a keyboard: Space flips, 1–4 rate.
            </p>
          )}
          <FlashCard
            key={`card ${turn}`}
            pose={pose}
            flipped={flipped}
            hint={firstSession}
            heading={target}
            show3d={settings.show3dOnCards}
            onFlip={flip}
            link={
              <Link to={poseLink!} state={poseState} onClick={leaveForPose} className="see-pose">
                See full pose ›
              </Link>
            }
          />
          <SafetyNote inSession />
          <div className="session-actions">
            {flipped ? (
              <GradeButtons
                intervals={preview(sm2, cardFor(progress, pose.id, new Date()), new Date())}
                onChoose={choose}
              />
            ) : (
              <button type="button" className="button button-large" aria-label="Show answer for this card" onClick={flip}>
                Show answer <Key name="Space" />
              </button>
            )}
          </div>
        </>
      )}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
      {asking && (
        <Dialog title="End this session?" onClose={finish}>
          <p>Your practice so far is saved. Stopping for pain or discomfort won't affect your streak.</p>
          <div className="actions">
            <button className="button" value="end">
              End session
            </button>
            <button className="button button-secondary" value="keep">
              Keep studying
            </button>
            <button className="button button-ghost" value="safety">
              Stop for safety
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** Shows which key does the same. CSS adds the text, so that it does not count as part of a button's label. */
const Key = ({ name }: { name: string }) => <kbd aria-hidden data-key={name} />;

function ActiveHeading() {
  const heading = useRef<HTMLHeadingElement>(null);
  useScreen("Study", heading);
  return (
    <h1 ref={heading} tabIndex={-1} className="visually-hidden">
      Study
    </h1>
  );
}

interface FlashCardProps {
  pose: Pose;
  flipped: boolean;
  /** Whether to say that a tap turns the card. */
  hint: boolean;
  /** Gets focus: the question, or the answer. */
  heading: RefObject<HTMLHeadingElement | null>;
  show3d: boolean;
  onFlip: () => void;
  link: ReactNode;
}

function FlashCard({ pose, flipped, hint, heading, show3d, onFlip, link }: FlashCardProps) {
  const viewer = useViewer(pose);
  const reduced = useReducedMotion();
  const [name, sanskrit] = pose.flashcardKeyInfo.front.split(" — ");
  return (
    <article
      className={`card flash-card ${flipped ? "flash-card-back" : ""} ${reduced ? "reduced" : ""}`}
      aria-label={flipped ? "Answer" : "Question"}
    >
      <CardViewer pose={pose} viewer={viewer} show3d={show3d} onTap={flipped ? undefined : onFlip} />
      {flipped ? (
        <div className="answer">
          <h2 ref={heading} tabIndex={-1}>
            {name}
            {sanskrit && (
              <>
                <span className="visually-hidden"> — </span>
                <span lang="sa-Latn" className="sanskrit">
                  {sanskrit}
                </span>
              </>
            )}
          </h2>
          <div className="chips">
            {pose.categories.map((category) => (
              <span key={category} className="chip">
                {categoryLabel(category)}
              </span>
            ))}
            <span className="chip">{DIFFICULTY_LABELS[pose.difficulty]}</span>
          </div>
          <p className="note">{DIFFICULTY_NOTE}</p>
          <div className="key-info">
            {pose.flashcardKeyInfo.back.map((line) =>
              line.startsWith("Caution:") ? (
                <p key={line} className="caution-line">
                  <TriangleAlert size={20} strokeWidth={1.75} aria-hidden />
                  {line}
                </p>
              ) : (
                <p key={line}>{line}</p>
              ),
            )}
          </div>
          <CautionBadges pose={pose} />
          <section>
            <h3>Modifications</h3>
            <ul>
              {pose.modifications.map(({ text }) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
          <section className="caution-card">
            <h3>
              <TriangleAlert size={20} strokeWidth={1.75} aria-hidden />
              Contraindications
            </h3>
            <ul>
              {pose.cautions.map((caution) => (
                <li key={caution}>{caution}</li>
              ))}
            </ul>
          </section>
          {link}
        </div>
      ) : (
        <div className="question">
          <h2 ref={heading} tabIndex={-1}>
            What's this pose?
          </h2>
          {hint && <p className="note">Tap to reveal</p>}
        </div>
      )}
    </article>
  );
}

function GradeButtons({ intervals, onChoose }: { intervals: Record<Grade, Interval>; onChoose: (grade: Grade) => void }) {
  return (
    <div role="group" aria-label="Rate your recall" className="grades">
      {GRADES.map((grade, i) => (
        <button
          key={grade}
          type="button"
          className={`grade grade-${grade}`}
          aria-label={`${GRADE_LABELS[grade]} ${intervals[grade].short}, review again in ${intervals[grade].long}`}
          onClick={() => onChoose(grade)}
        >
          <span>{GRADE_LABELS[grade]}</span>{" "}
          <small>{intervals[grade].short}</small>
          <Key name={String(i + 1)} />
        </button>
      ))}
    </div>
  );
}

/** Goes away after 5 seconds, but not while someone points at it or focuses it. */
function Toast({ text, onUndo, onGone }: { text: string; onUndo?: () => void; onGone: () => void }) {
  const [held, setHeld] = useState(false);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => gone.current(), 5000);
    return () => clearTimeout(timer);
  }, [held]);
  return (
    <div
      className="toast"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {/* A rating is already announced. A problem is not. */}
      <span role={onUndo ? undefined : "alert"}>{text}</span>
      {onUndo && (
        <button type="button" onClick={onUndo}>
          <Undo2 size={16} strokeWidth={2} aria-hidden />
          Undo
        </button>
      )}
    </div>
  );
}

interface SummaryProps {
  session: Session;
  progress: ProgressData;
  content: DeckContent;
  poseId: string | null;
  onUndo: () => void;
}

function Summary({ session, progress, content, poseId, onUndo }: SummaryProps) {
  const settings = useSettings();
  const now = new Date();
  const next = nextReview(progress.cards, now);
  const { current } = streaks(progress.dailyStats, now);
  const more = !poseId && buildQueue("due", progress, content, settings, now).length > 0;
  return (
    <Page heading={session.end === "complete" ? "Session complete" : "Session ended"} className="narrow summary">
      {session.end === "safety" && <p>Practice saved. Take your time and rest.</p>}
      {session.reviewed.length > 0 && (
        <div className="card">
          <p className="strong">
            <Check size={24} strokeWidth={1.75} aria-hidden />
            You reviewed {poseCount(session.reviewed.length)}.
          </p>
          <p>{GRADES.map((grade) => `${GRADE_LABELS[grade]} ${session.grades[grade]}`).join(" · ")}</p>
        </div>
      )}
      <Streak days={current} />
      {next && (
        <p>
          Next review: {poseCount(next.count)} {relativeTime(next.at, now)}
        </p>
      )}
      <div className="actions">
        {poseId ? (
          <Link to={`/poses/${poseId}`} className="button">
            Back to pose
          </Link>
        ) : (
          <Link to="/progress" className="button">
            See your progress
          </Link>
        )}
        {more && (
          <Link to="/study" className="button button-secondary">
            Study more
          </Link>
        )}
        {session.undo && (
          <button type="button" className="button button-ghost" onClick={onUndo}>
            <Undo2 size={20} strokeWidth={1.75} aria-hidden />
            Undo last rating
          </button>
        )}
        <Link to="/" className="button button-ghost">
          Done
        </Link>
      </div>
    </Page>
  );
}

function NothingDue({ progress, content }: { progress: ProgressData; content: DeckContent }) {
  const settings = useSettings();
  const now = new Date();
  const next = nextReview(progress.cards, now);
  const unseen = newPoses(progress, content).length > 0;
  const left = newLeftToday(progress, settings, now) > 0;
  return (
    <Page heading="You're all caught up." title="Study" className="narrow">
      {next && <p>Next review: {relativeTime(next.at, now)}.</p>}
      {unseen && !left && settings.newPerDay > 0 && <p>You've learned today's new poses. Nice work.</p>}
      <div className="actions">
        {unseen && left && (
          <Link to="/study?deck=new" className="button">
            Learn new poses
          </Link>
        )}
        <Link to="/poses" className={unseen && left ? "button button-ghost" : "button"}>
          Browse poses
        </Link>
      </div>
    </Page>
  );
}
