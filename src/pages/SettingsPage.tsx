import { ChevronRight, Minus, Plus } from "lucide-react";
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Dialog } from "../Dialog";
import { Page } from "../Page";
import { localDate } from "../progress/dates";
import { mergeProgress, replaceProgress, reset, streaks, toExport } from "../progress/progress";
import {
  EMPTY, exportSchema, MAX_NEW_PER_DAY, MAX_PER_SESSION, type ProgressExport, type Settings,
} from "../progress/schema";
import { poseCount } from "../progress/Streak";
import { saveSettings, useSettings } from "../settings";
import { clearRecentPoses } from "../recent";
import { hasReadFailed, loadProgress, updateProgress, useReadFailed } from "../storage";
import { forgetSession } from "../study/session";

const ABOUT = [
  { to: "/safety", label: "Safety notes" },
  { to: "/licenses", label: "Credits & licenses" },
];

export function SettingsPage() {
  const settings = useSettings();
  return (
    <Page heading="Settings" back={{ to: "/", label: "Home" }} className="narrow settings">
      <h2>Study</h2>
      <div className="card">
        <Stepper
          label="New poses per day"
          value={settings.newPerDay}
          min={0}
          max={MAX_NEW_PER_DAY}
          step={1}
          onChange={(newPerDay) => saveSettings({ newPerDay })}
        />
        <Stepper
          label="Max cards per session"
          value={settings.maxPerSession}
          min={5}
          max={MAX_PER_SESSION}
          step={5}
          onChange={(maxPerSession) => saveSettings({ maxPerSession })}
        />
      </div>
      <h2>Display & motion</h2>
      <div className="card">
        <Choice
          setting="motion"
          legend="Animation"
          options={[["system", "Follow system"], ["reduce", "Always reduce motion"], ["animate", "Always animate"]]}
        />
        <label className="setting">
          Show 3D on flash cards
          <input
            type="checkbox"
            checked={settings.show3dOnCards}
            onChange={(event) => saveSettings({ show3dOnCards: event.target.checked })}
          />
        </label>
        <Choice setting="body" legend="3D body" options={[["male", "Male"], ["female", "Female"]]} />
      </div>
      <h2>Your data</h2>
      <YourData />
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

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function Stepper({ label, value, min, max, step, onChange }: StepperProps) {
  const button = (name: string, next: number, icon: ReactNode) => (
    <button
      type="button"
      className="icon-button"
      aria-label={name}
      aria-disabled={value === next}
      onClick={() => onChange(next)}
    >
      {icon}
    </button>
  );
  return (
    <div className="setting" role="group" aria-label={label}>
      <span>{label}</span>
      <span className="stepper">
        {button("Fewer", Math.max(min, value - step), <Minus size={20} strokeWidth={1.75} aria-hidden />)}
        <output>{value}</output>
        {button("More", Math.min(max, value + step), <Plus size={20} strokeWidth={1.75} aria-hidden />)}
      </span>
    </div>
  );
}

function Choice<Key extends "motion" | "body">(props: {
  setting: Key;
  legend: string;
  options: [Settings[Key], string][];
}) {
  const settings = useSettings();
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      {props.options.map(([value, label]) => (
        <label key={value}>
          <input
            type="radio"
            name={props.setting}
            checked={settings[props.setting] === value}
            onChange={() => saveSettings({ [props.setting]: value })}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

const NOT_SAVED = "Your progress can't be saved in this browser mode. You can still study.";

function YourData() {
  const settings = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [backup, setBackup] = useState<ProgressExport | null>(null);
  const [asking, setAsking] = useState(false);
  const readFailed = useReadFailed();

  async function download() {
    setMessage("");
    setError("");
    const now = new Date();
    const progress = await loadProgress();
    // A backup without the saved progress would mislead.
    if (hasReadFailed()) {
      setError("We couldn't read your saved progress.");
      return;
    }
    const text = JSON.stringify(toExport(progress, settings, now), null, 2);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `yoga-progress-${localDate(now)}.json`;
    link.click();
    // Some browsers read the file only after the click.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setMessage("Your backup was downloaded.");
  }

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const chosen = input.files?.[0];
    if (!chosen) return;
    setMessage("");
    setError("");
    setBackup(null);
    try {
      setBackup(exportSchema.parse(JSON.parse(await chosen.text())));
    } catch {
      setError("That file isn't a progress backup from this app.");
    }
    // So that choosing the same file again works.
    input.value = "";
  }

  async function restore(choice: "replace" | "merge") {
    if (!backup) return;
    setBackup(null);
    forgetSession();
    const saved = await updateProgress((data) => (choice === "merge" ? mergeProgress : replaceProgress)(data, backup));
    if (choice === "replace") saveSettings(backup.settings);
    setMessage(saved ? `Your progress was ${choice === "merge" ? "merged" : "replaced"}.` : NOT_SAVED);
  }

  async function confirmReset(choice: string) {
    setAsking(false);
    if (choice !== "reset") return;
    forgetSession();
    clearRecentPoses();
    setMessage((await updateProgress(reset)) ? "Your progress was reset." : NOT_SAVED);
  }

  return (
    <div className="card your-data">
      <button type="button" className="button button-secondary" disabled={readFailed} onClick={() => void download()}>
        Export progress
      </button>
      <button type="button" className="button button-secondary" onClick={() => file.current?.click()}>
        Import progress
      </button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        aria-label="Progress backup file"
        hidden
        onChange={(event) => void read(event)}
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {backup && <Preview backup={backup} onChoose={(choice) => void restore(choice)} onCancel={() => setBackup(null)} />}
      <button type="button" className="button button-danger" onClick={() => setAsking(true)}>
        Reset all progress
      </button>
      <p role="status" className="strong">
        {message}
      </p>
      {asking && (
        <Dialog title="Reset all progress?" onClose={(choice) => void confirmReset(choice)}>
          <p>
            This clears your review history and streaks on this device. Export a backup first if you want to keep it.
          </p>
          <div className="actions">
            <button className="button button-secondary">Cancel</button>
            <button className="button button-danger" value="reset">
              Reset everything
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Preview({ backup, onChoose, onCancel }: {
  backup: ProgressExport;
  onChoose: (choice: "replace" | "merge") => void;
  onCancel: () => void;
}) {
  const studied = backup.cards.filter((card) => card.reps > 0).length;
  const { longest } = streaks(replaceProgress(EMPTY, backup).dailyStats, new Date());
  const date = new Date(backup.exportedAt).toLocaleDateString(undefined, { dateStyle: "medium" });
  return (
    <div className="import-preview" role="group" aria-label="Backup">
      <p role="status">
        Backup from {date}: {poseCount(studied)} studied, {longest}-day longest streak.
      </p>
      <button type="button" className="button" onClick={() => onChoose("merge")}>
        Merge with my progress
      </button>
      <button type="button" className="button button-secondary" onClick={() => onChoose("replace")}>
        Replace my progress
      </button>
      <button type="button" className="button button-ghost" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
