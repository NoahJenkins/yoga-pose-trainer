import { Check, Flame, Sprout } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { loadPoses } from "../content/load";
import type { Pose } from "../content/schema";
import { Page } from "../Page";
import { FilterChip } from "../poses/FilterChip";
import { PoseImage } from "../poses/PoseImage";
import { localDate } from "../progress/dates";
import { MASTERY_LABELS, MasteryBadge, nextDue } from "../progress/Mastery";
import { calendar, countPracticed, masteryRows, SORTS, type Day, type Sort } from "../progress/overview";
import { countPoses, hasProgress, masteryPercent, streaks, type Mastery } from "../progress/progress";
import type { ProgressData } from "../progress/schema";
import { poseCount, Stats } from "../progress/Streak";
import { retryRead, useProgress, useReadFailed } from "../storage";

const WEEKS = 26;
const PHONE_WEEKS = 12;
const SORT_LABELS: Record<Sort, string> = { due: "Due first", name: "Name", mastery: "Mastery" };
const STATES: Mastery[] = ["learning", "learned", "mastered", "new"];

export function ProgressPage() {
  const progress = useProgress();
  const readFailed = useReadFailed();
  return (
    <Page heading="Progress" className="progress">
      {readFailed && (
        <div role="alert" className="card empty">
          <p>
            We couldn't read your saved progress.
            {progress && hasProgress(progress) && " This page shows only what was saved since then."}
          </p>
          <button type="button" className="button" onClick={() => void retryRead()}>
            Try again
          </button>
        </div>
      )}
      {!progress ? (
        <Skeleton />
      ) : hasProgress(progress) ? (
        <Overview progress={progress} />
      ) : (
        !readFailed && <Empty />
      )}
      <Link to="/settings" className="data-link">
        Export or import progress ›
      </Link>
    </Page>
  );
}

function Skeleton() {
  return (
    <div className="page skeleton" aria-hidden>
      <div className="skeleton-tile" />
      <div className="skeleton-tile" />
    </div>
  );
}

function Empty() {
  return (
    <div className="card empty">
      <span className="empty-picture">
        <Sprout size={48} strokeWidth={1.5} aria-hidden />
      </span>
      <p className="strong">Your progress will show up here.</p>
      <Link to="/study" className="button">
        Start your first session
      </Link>
    </div>
  );
}

/** The poses, for the parts that need them. The other parts do not wait. */
function usePoses() {
  // Without waiting when they are there, so that going back can restore the scroll position.
  const [poses, setPoses] = useState(loadPoses.loaded);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    loadPoses().then(
      (all) => {
        setPoses(all);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);
  return { poses, failed, load };
}

function Overview({ progress }: { progress: ProgressData }) {
  const { poses, failed, load } = usePoses();
  const now = new Date();
  const counts = poses && countPoses(progress, poses.map(({ id }) => id), now);
  const weeks = calendar(progress.dailyStats, WEEKS, now);
  return (
    <>
      <div className="overview">
        <StreakCard {...streaks(progress.dailyStats, now)} week={weeks.at(-1)!} today={localDate(now)} />
        <Stats
          stats={[
            { label: "Due", value: counts?.due },
            { label: "New", value: counts?.new },
            { label: "Learned", value: counts?.learned },
            { label: "Mastered", value: counts?.mastered },
          ]}
        />
      </div>
      <Heatmap weeks={weeks} />
      {poses ? (
        <PoseMastery progress={progress} poses={poses} now={now} />
      ) : failed ? (
        <div role="alert" className="card empty">
          <p>We couldn't load the poses.</p>
          <button type="button" className="button" onClick={load}>
            Try again
          </button>
        </div>
      ) : (
        <Skeleton />
      )}
    </>
  );
}

/** Making a formatter is slow and the heatmap has many days, so each one is made once. A date has no time zone, so UTC does. */
const formatter = (options: Intl.DateTimeFormatOptions) => {
  const { format } = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (date: string) => format(Date.parse(date));
};
const formatInitial = formatter({ weekday: "narrow" });
const formatWeekday = formatter({ weekday: "long" });
const formatMonth = formatter({ month: "short" });
const formatWeek = formatter({ month: "long", day: "numeric" });
const formatDay = formatter({ weekday: "short", month: "short", day: "numeric" });

function StreakCard({ current, longest, week, today }: { current: number; longest: number; week: Day[]; today: string }) {
  return (
    <section className="card streak-card">
      <div className="streak-top">
        <h2>
          <Flame size={28} strokeWidth={1.75} aria-hidden />
          {current > 0 ? (
            <span>
              <span className="streak-days">{current}</span> day streak
            </span>
          ) : (
            "Start a streak today"
          )}
        </h2>
        <p className="muted">
          Longest: {longest} {longest === 1 ? "day" : "days"}
        </p>
      </div>
      <ul className="week" aria-label="This week">
        {week.map(({ date, practiced, isFuture }) => (
          <li key={date} aria-current={date === today ? "date" : undefined}>
            <span aria-hidden>{formatInitial(date)}</span>
            <i className={practiced ? "practiced" : isFuture ? "future" : ""} aria-hidden>
              {practiced && <Check size={16} strokeWidth={3} />}
            </i>
            <span className="visually-hidden">
              {formatWeekday(date)}:{" "}
              {practiced ? "practiced" : isFuture ? "still to come" : "no practice recorded"}
            </span>
          </li>
        ))}
      </ul>
      <p className="note">
        Any practice counts as a day, including a short session, modified or rest poses, or a flow. Each day counts once,
        no matter how long you practice. Stopping because of pain never takes away your progress.
      </p>
    </section>
  );
}

const reviewCount = (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`;
const dayCount = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

function dayLabel({ date, practiced, reviews }: Day) {
  return `${formatDay(date)}: ${practiced ? `practiced${reviews ? `, ${reviewCount(reviews)}` : ""}` : "no practice recorded"}`;
}

/** How many days each key moves. A column is a week. */
const KEYS: Record<string, number> = {
  ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7, Home: -Infinity, End: Infinity,
};

/**
 * 26 weeks. A phone shows the last 12 and scrolls to the others. One day at a time is in the tab order, and the arrow keys
 * move to the others. A focused or tapped day shows its details below.
 */
function Heatmap({ weeks }: { weeks: Day[][] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const days = weeks.flat().filter((day) => !day.isFuture);
  const [chosen, setChosen] = useState<string>();
  const chosenDay = days.find(({ date }) => date === chosen);
  const tabStop = (chosenDay ?? days.at(-1)!).date;

  function move(event: KeyboardEvent) {
    const step = KEYS[event.key];
    if (step === undefined || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const to = days.findIndex(({ date }) => date === tabStop) + step;
    // Left and right stay in the same row, so they stop at the edge.
    if (Math.abs(step) === 7 && !days[to]) return;
    const { date } = days[Math.max(0, Math.min(days.length - 1, to))]!;
    scroller.current!.querySelector<HTMLElement>(`[data-date="${date}"]`)!.focus();
  }

  useLayoutEffect(() => {
    scroller.current!.scrollLeft = scroller.current!.scrollWidth;
  }, []);
  // A label where a month starts, when there is room for it before the next one and the edge.
  const months = weeks.map(([monday]) => monday!.date.slice(0, 7));
  const hasLabel = (i: number) =>
    months[i] !== months[i - 1] && i < weeks.length - 1 && (i > 0 || months[i + 2] === months[i]);
  const recent = countPracticed(weeks.slice(-PHONE_WEEKS));

  return (
    <section>
      <h2>Practice days</h2>
      <figure className="card heatmap">
        <figcaption>
          Practiced on {dayCount(recent)} in the last {PHONE_WEEKS} weeks, and on {dayCount(countPracticed(weeks))} in the
          last {WEEKS}.
        </figcaption>
        <div className="heat">
          <div className="heat-weekdays" aria-hidden>
            {weeks[0]!.map(({ date }) => (
              <span key={date}>{formatInitial(date)}</span>
            ))}
          </div>
          <div
            ref={scroller}
            className="heat-scroller"
            role="group"
            aria-label={`The last ${WEEKS} weeks`}
            onKeyDown={move}
          >
            <div className="heat-grid">
              {weeks.map((week, i) => (
                <div key={week[0]!.date} className="heat-week">
                  <span className="heat-month" aria-hidden>{hasLabel(i) && formatMonth(week[0]!.date)}</span>
                  {week.map((day) => {
                    if (day.isFuture) return <i key={day.date} />;
                    const label = dayLabel(day);
                    return (
                      <i
                        key={day.date}
                        role="img"
                        className={`heat-${day.level}`}
                        title={label}
                        aria-label={label}
                        data-date={day.date}
                        tabIndex={day.date === tabStop ? 0 : -1}
                        onFocus={() => setChosen(day.date)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="visually-hidden">
              <table>
                <caption>Practiced days by week</caption>
                <thead>
                  <tr>
                    <th scope="col">Week of</th>
                    <th scope="col">Practiced</th>
                    <th scope="col">Reviews</th>
                  </tr>
                </thead>
                <tbody>
                  {weeks.map((week) => (
                    <tr key={week[0]!.date}>
                      <th scope="row">{formatWeek(week[0]!.date)}</th>
                      <td>
                        {week
                          .filter(({ practiced }) => practiced)
                          .map(({ date, reviews }) =>
                            formatWeekday(date) + (reviews ? ` (${reviewCount(reviews)})` : ""),
                          )
                          .join(", ") || "No practice recorded"}
                      </td>
                      <td>{week.reduce((sum, { reviews }) => sum + reviews, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* A screen reader already reads the focused day. */}
        <p className="heat-detail" aria-hidden>
          {chosenDay ? dayLabel(chosenDay) : "Choose a day to see its details."}
        </p>
        <div className="heat-legend">
          <span>
            <i className="heat-0" /> No practice recorded
          </span>
          <span>
            <i className="heat-1" />
            <i className="heat-2" />
            <i className="heat-3" />
            <i className="heat-4" /> Practiced, stronger color with more reviews
          </span>
        </div>
      </figure>
    </section>
  );
}

function PoseMastery({ progress, poses, now }: { progress: ProgressData; poses: Pose[]; now: Date }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  // The choices live in the URL, so that they are still there after opening a pose and going back.
  const sort = SORTS.find((name) => name === params.get("sort")) ?? "due";
  const state = STATES.find((name) => name === params.get("state"));
  const rows = masteryRows(poses, progress, { sort, state }, now);

  function update(change: { sort?: Sort; state?: Mastery }) {
    const next = { sort, state, ...change };
    setParams(
      { ...(next.sort !== "due" && { sort: next.sort }), ...(next.state && { state: next.state }) },
      { replace: true, preventScrollReset: true },
    );
  }

  return (
    <section className="pose-mastery">
      <div className="mastery-top">
        <h2>Pose mastery</h2>
        <label>
          Sort by
          <select value={sort} onChange={(event) => update({ sort: event.target.value as Sort })}>
            {SORTS.map((name) => (
              <option key={name} value={name}>
                {SORT_LABELS[name]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div role="group" aria-label="State" className="chip-row">
        <FilterChip label="All" selected={!state} onClick={() => update({ state: undefined })} />
        {STATES.map((name) => (
          <FilterChip
            key={name}
            label={MASTERY_LABELS[name]}
            selected={name === state}
            onClick={() => update({ state: name === state ? undefined : name })}
          />
        ))}
      </div>
      <p role="status" className="strong">
        {rows.length > 0 ? poseCount(rows.length) : `No poses are ${MASTERY_LABELS[state!].toLowerCase()} right now.`}
      </p>
      <ul className="mastery-list">
        {rows.map(({ pose, card }) => (
          <li key={pose.id}>
            <Link
              to={`/poses/${pose.id}`}
              state={{ from: `/progress${location.search}`, depth: 1 }}
              className="pose-tile mastery-row"
            >
              <PoseImage pose={pose} kind="thumbnail" />
              <span className="mastery-name">
                <span className="strong">{pose.name}</span>
                <MasteryBadge card={card} />
              </span>
              <span className="mastery-bar">
                <i aria-hidden>
                  <b style={{ width: `${masteryPercent(card)}%` }} />
                </i>
                {masteryPercent(card)}%
              </span>
              <span className="mastery-due">{nextDue(card, now)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
