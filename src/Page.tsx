import { ArrowLeft } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { SafetyNote } from "./Safety";
import { useScreen } from "./useScreen";

interface PageProps {
  heading: string;
  /** The name in the browser tab, when it differs from the heading. */
  title?: string;
  back?: { to: string; label: string };
  className?: string;
  inSession?: boolean;
  children: ReactNode;
}

/** The parts that every screen shares: one heading, the tab title, and the short safety note. */
export function Page({ heading, title = heading, back, className, inSession, children }: PageProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useScreen(title, ref);
  return (
    <div className={`page ${className ?? ""}`}>
      {back && (
        <Link to={back.to} className="back">
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
          {back.label}
        </Link>
      )}
      <h1 ref={ref} tabIndex={-1}>
        {heading}
      </h1>
      {children}
      <SafetyNote inSession={inSession} />
    </div>
  );
}
