import { Link } from "react-router";
import { Page } from "../Page";

export function HomePage() {
  return (
    <Page heading="Learn yoga poses, one card at a time." title="Yoga Pose Trainer" className="home">
      <p>
        Short, calm review sessions with a 3D guide you can turn around to see every angle. A few minutes a day is
        enough.
      </p>
      <p className="muted">We're still building this site. Poses and study sessions are coming soon.</p>
      <div className="actions">
        <Link to="/study?deck=starter" className="button button-large">
          Start with 5 poses
        </Link>
        <Link to="/poses" className="button button-ghost">
          Browse poses
        </Link>
      </div>
    </Page>
  );
}
