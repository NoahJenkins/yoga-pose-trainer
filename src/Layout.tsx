import { ChartNoAxesColumn, House, Layers, PersonStanding, Settings, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useOnlyMemory } from "./storage";

const TABS = [
  { to: "/", label: "Home", Icon: House },
  { to: "/poses", label: "Poses", Icon: PersonStanding },
  { to: "/study", label: "Study", Icon: Layers },
  { to: "/progress", label: "Progress", Icon: ChartNoAxesColumn },
];

/** Page chrome. CSS shows the header navigation from 768px and the bottom tabs below that. */
export function Layout() {
  const isHome = useLocation().pathname === "/";
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className={isHome ? "app-header" : "app-header wide-only"}>
        <Link to="/" className="wordmark">
          Yoga Pose Trainer
        </Link>
        <nav aria-label="Main" className="header-nav">
          {TABS.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <NavLink to="/settings" className="icon-button" aria-label="Settings">
          <Settings size={24} strokeWidth={1.75} aria-hidden />
        </NavLink>
      </header>
      <main id="main" tabIndex={-1}>
        <StorageBanner />
        <Outlet />
      </main>
      <nav aria-label="Main" className="tab-bar">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to}>
            <Icon size={24} strokeWidth={1.75} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      {/* The router gives every page that is loaded first the key "default", and one page must not get the position of another. */}
      <ScrollRestoration getKey={({ key, pathname }) => (key === "default" ? pathname : key)} />
    </>
  );
}

function StorageBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (!useOnlyMemory() || dismissed) return null;
  return (
    <div role="status" className="banner">
      <p>Your progress can't be saved in this browser mode. You can still study.</p>
      <button type="button" className="icon-button" aria-label="Dismiss" onClick={() => setDismissed(true)}>
        <X size={20} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
