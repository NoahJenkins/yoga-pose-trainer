import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, Outlet } from "react-router";
import { DISCLAIMER, DISCLAIMER_VERSION } from "./disclaimer";
import { readMeta, writeMeta } from "./storage";
import { useScreen } from "./useScreen";

export function Disclaimer() {
  return DISCLAIMER.map((paragraph) => <p key={paragraph}>{paragraph}</p>);
}

/** The short note for every screen. `inSession` opens the full text over a study session instead of leaving it. */
export function SafetyNote({ inSession = false }: { inSession?: boolean }) {
  const [open, setOpen] = useState(false);
  const label = "Read safety notes ›";
  return (
    <>
      <p className="safety-note">
        Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness.{" "}
        {inSession ? (
          <button type="button" className="link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {label}
          </button>
        ) : (
          <Link to="/safety">{label}</Link>
        )}
      </p>
      {open && <SafetyDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function SafetyDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>Safety notes</h2>
      <Disclaimer />
      <div className="actions">
        <button type="button" className="button" onClick={() => dialog.current?.close()}>
          Close
        </button>
        <Link to="/safety" className="button button-ghost">
          Open the safety page
        </Link>
      </div>
    </dialog>
  );
}

/** Wraps the routes where people practice. They do not mount until the current disclaimer is acknowledged. */
export function SafetyGate() {
  const [status, setStatus] = useState<"reading" | "needed" | "acknowledged">("reading");

  useEffect(() => {
    let active = true;
    void readMeta().then((meta) => {
      if (active) setStatus(meta.disclaimerVersion === DISCLAIMER_VERSION ? "acknowledged" : "needed");
    });
    return () => {
      active = false;
    };
  }, []);

  async function acknowledge() {
    await writeMeta({ disclaimerVersion: DISCLAIMER_VERSION, disclaimerAcceptedAt: new Date().toISOString() });
    setStatus("acknowledged");
  }

  if (status === "reading") return null;
  if (status === "acknowledged") return <Outlet />;
  return (
    <Acknowledgement>
      <button type="button" className="button button-large" onClick={() => void acknowledge()}>
        I understand — continue
      </button>
    </Acknowledgement>
  );
}

function Acknowledgement({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useScreen("Before you practice", heading);

  function show() {
    if (!dialog.current?.open) dialog.current?.showModal();
    // Start at the text, not at the button below it.
    heading.current?.focus();
  }
  useEffect(show, []);

  return (
    // Some browsers close a dialog on a second Esc or a Back gesture without asking, so `onClose` shows it again.
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => event.preventDefault()}
      onClose={show}
    >
      <h1 id={titleId} ref={heading} tabIndex={-1}>
        Before you practice
      </h1>
      <Disclaimer />
      <p className="strong">Acknowledging this note does not mean you have medical clearance to practice.</p>
      <div className="actions">
        {children}
        <Link to="/" replace className="button button-ghost">
          Not now
        </Link>
      </div>
    </dialog>
  );
}
