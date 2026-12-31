import { useEffect, useState } from "react";
import { Link } from "react-router";
import { loadPoses, loadSafety } from "../content/load";
import type { Pose } from "../content/schema";
import { Page } from "../Page";
import { PoseImage } from "../poses/PoseImage";
import { countPoses, hasProgress, streaks } from "../progress/progress";
import type { ProgressData } from "../progress/schema";
import { poseCount, Stats, Streak } from "../progress/Streak";
import { recentPoses } from "../recent";
import { useSettings } from "../settings";
import { useProgress } from "../storage";
import { newLeftToday, newPoses } from "../study/session";

interface Content {
  poses: Pose[];
  starter: Pose[];
}

/** The poses for this page. Without them, the page still works. */
function useContent(): Content | null {
  const [content, setContent] = useState<Content | null>(null);
  useEffect(() => {
    Promise.all([loadPoses(), loadSafety()]).then(
      ([poses, { starterDeck }]) =>
        setContent({
          poses,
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
  if (!progress) return <HomeSkeleton />;
  // Practice that was logged on a pose page counts too.
  const isFirstVisit = !progress.meta.onboardedAt && !hasProgress(progress);
  if (isFirstVisit) {
    return (
      <Page heading="Learn yoga poses, one card at a time." title="Yoga Pose Trainer" className="home">
        <Welcome />
        {content && <Starter poses={content.starter} />}
      </Page>
    );
  }
  return (
    <Page heading="Welcome back" title="Yoga Pose Trainer" className="home">
      <div className="dashboard">
        <Today progress={progress} content={content} />
        {content && <Featured content={content} />}
      </div>
    </Page>
  );
}

function HomeSkeleton() {
  return (
    <div className="page skeleton" aria-hidden>
      <div className="skeleton-line" />
      <div className="skeleton-tile" />
      <div className="skeleton-line" />
    </div>
  );
}

/** The poses that someone opened last, or else the starter set. */
function Featured({ content: { poses, starter } }: { content: Content }) {
  const recent = recentPoses().flatMap((id) => poses.find((pose) => pose.id === id) ?? []);
  if (recent.length === 0) return <Starter poses={starter} />;
  return (
    <section className="starter">
      <h2>Recently viewed</h2>
      <ul tabIndex={0} aria-label="Recently viewed poses">
        {recent.map((pose) => (
          <li key={pose.id}>
            <PoseTile pose={pose} name={pose.name} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Starter({ poses }: { poses: Pose[] }) {
  if (poses.length === 0) return null;
  return (
    <section className="starter">
      <h2>Start here</h2>
      <ol tabIndex={0} aria-label="Starter poses, in learning order">
        {poses.map((pose, i) => (
          <li key={pose.id}>
            <PoseTile pose={pose} name={`${i + 1}. ${pose.name}`} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function PoseTile({ pose, name }: { pose: Pose; name: string }) {
  return (
    <Link to={`/poses/${pose.id}`} className="pose-tile">
      <PoseImage pose={pose} kind="thumbnail" />
      <span className="strong">{name}</span>
    </Link>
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
  const poseIds = content?.poses.map(({ id }) => id) ?? progress.cards.map(({ poseId }) => poseId);
  const { due, learned, mastered } = countPoses(progress, poseIds, now);
  const canLearn =
    newLeftToday(progress, settings, now) > 0 &&
    (!content || newPoses(progress, { poseIds, starter: [] }).length > 0);
  return (
    <div className="dashboard-main">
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
      <Stats
        stats={[
          { label: "Learned", value: learned },
          { label: "Mastered", value: mastered },
          { label: "Due", value: due },
        ]}
      />
    </div>
  );
}
