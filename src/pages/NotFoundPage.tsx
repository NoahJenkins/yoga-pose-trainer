import { Link } from "react-router";
import { Page } from "../Page";

export function NotFoundPage() {
  return (
    <Page heading="We couldn't find that page." title="Page not found" className="narrow">
      <div className="actions">
        <Link to="/" className="button">
          Go to Home
        </Link>
        <Link to="/poses" className="button button-ghost">
          Browse poses
        </Link>
      </div>
    </Page>
  );
}
