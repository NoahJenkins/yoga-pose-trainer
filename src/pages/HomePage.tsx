import { useEffect, useState } from "react";
import { Link } from "react-router";
import { loadPoses, loadSafety } from "../content/load";
import type { Pose } from "../content/schema";
import { Page } from "../Page";
import { PoseImage } from "../poses/PoseImage";
import { isDue, mastery, streaks } from "../progress/progress";
import type { ProgressData } from "../progress/schema";
import { poseCount, Streak } from "../progress/Streak";
import { useSettings } from "../settings";
import { useProgress } from "../storage";
import { newLeftToday, newPoses } from "../study/session";

interface Content {
  poseIds: string[];
  starter: Pose[];
}

/** The poses for this page. Without them, the page still works. */
function useContent(): Content | null {
  const [content, setContent] = useState<Content | null>(null);
  useEffect(() => {
    Promise.all([loadPoses(), loadSafety()]).then(
      ([poses, { starterDeck }]) =>
        setContent({
          poseIds: poses.map(({ id }) => id),
          starter: starterDeck.flatMap((id) => poses.find((pose) => pose.id === id) ?? []),
        }),
      () => {},
    );
  }, []);
  return content;
}

export function HomePage() {
  const progress = useProgress();
  const content = useContent();
  if (!progress) return null;
  const isFirstVisit = !progress.meta.onboardedAt && progress.reviewLog.length === 0;
  return (
    <Page
      heading={isFirstVisit ? "Learn yoga poses, one card at a time." : "Welcome back"}
      title="Yoga Pose Trainer"
      className="home"
    >
      {isFirstVisit ? <Welcome /> : <Today progress={progress} content={content} />}
      {content && content.starter.length > 0 && (
        <section className="starter">
          <h2>Start here</h2>
          <ol tabIndex={0} aria-label="Starter poses, in learning order">
            {content.starter.map((pose, i) => (
              <li key={pose.id}>
                <Link to={`/poses/${pose.id}`} className="pose-tile">
                  <PoseImage pose={pose} kind="thumbnail" />
                  <span className="strong">
                    {i + 1}. {pose.name}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Page>
  );
}

function Welcome() {
  return (
    <div className="card welcome">
      <p>
        Short, calm review sessions with a 3D guide you can turn around to see every angle. A few minutes a day is
        enough.
      </p>
      <div className="actions">
        <Link to="/study?deck=starter" className="button button-large">
          Start with 5 poses
        </Link>
        <Link to="/poses" className="button button-ghost">
          Browse poses
        </Link>
      </div>
    </div>
  );
}

function Today({ progress, content }: { progress: ProgressData; content: Content | null }) {
  const settings = useSettings();
  const now = new Date();
  // A backup can hold cards of poses that this site does not have.
  const cards = progress.cards.filter(({ poseId }) => !content || content.poseIds.includes(poseId));
  const due = cards.filter((card) => isDue(card, now)).length;
  const canLearn =
    newLeftToday(progress, settings, now) > 0 &&
    (!content || newPoses(progress, { poseIds: content.poseIds, starter: [] }).length > 0);
  const countOf = (level: "learned" | "mastered") => cards.filter((card) => mastery(card) === level).length;
  return (
    <>
      <div className="card today">
        <h2>{due > 0 ? `${poseCount(due)} due today` : "You're all caught up for today."}</h2>
        <Streak days={streaks(progress.dailyStats, now).current} />
        <div className="actions">
          {due > 0 ? (
            <Link to="/study" className="button button-large">
              Review {poseCount(due)}
            </Link>
          ) : (
            canLearn && (
              <Link to="/study?deck=new" className="button button-large">
                Learn new poses
              </Link>
            )
          )}
          <Link to="/poses" className="button button-ghost">
            Browse poses
          </Link>
        </div>
      </div>
      <dl className="stats">
        {(
          [
            ["Learned", countOf("learned")],
            ["Mastered", countOf("mastered")],
            ["Due", due],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="card">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
