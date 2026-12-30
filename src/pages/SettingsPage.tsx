import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Page } from "../Page";

const ABOUT = [
  { to: "/safety", label: "Safety notes" },
  { to: "/licenses", label: "Credits & licenses" },
];

export function SettingsPage() {
  return (
    <Page heading="Settings" back={{ to: "/", label: "Home" }} className="narrow">
      <p>Study, display, and data settings are coming soon.</p>
      <h2>About</h2>
      <ul className="card link-list">
        {ABOUT.map(({ to, label }) => (
          <li key={to}>
            <Link to={to}>
              {label}
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
