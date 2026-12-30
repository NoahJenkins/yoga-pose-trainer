import { Page } from "../Page";

// Simple stand-ins. The feature that builds each screen moves it to its own file.

export function StudyPage() {
  return (
    <Page heading="Study" inSession>
      <p className="card">Study sessions are coming soon.</p>
    </Page>
  );
}

export function ProgressPage() {
  return (
    <Page heading="Progress">
      <p className="card">Your progress will show up here.</p>
    </Page>
  );
}
