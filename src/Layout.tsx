import { ChartNoAxesColumn, House, Layers, PersonStanding, Settings } from "lucide-react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";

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
      <ScrollRestoration />
    </>
  );
}
