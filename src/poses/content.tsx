import { useEffect, useRef } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { loadPoses, loadSafety } from "../content/load";
import { SafetyNote } from "../Safety";
import { useScreen } from "../useScreen";

// The routes load the content before they show a screen, so that going back can restore the scroll position.
async function loader() {
  const [poses, safety] = await Promise.all([loadPoses(), loadSafety()]);
  return { poses, safety };
}

export const usePoseContent = () => useLoaderData<typeof loader>();

function ContentError() {
  const { revalidate, state } = useRevalidator();
  const heading = useRef<HTMLHeadingElement>(null);
  useScreen("Poses", heading);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="page narrow">
      <h1 ref={heading} tabIndex={-1}>
        We couldn't load the poses.
      </h1>
      <div className="actions">
        <button type="button" className="button" disabled={state === "loading"} onClick={() => void revalidate()}>
          Try again
        </button>
      </div>
      <SafetyNote />
    </div>
  );
}

function LibrarySkeleton() {
  return (
    <div className="page skeleton" aria-hidden>
      <div className="skeleton-line" />
      <div className="pose-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton-tile" />
        ))}
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="page skeleton pose-columns" aria-hidden>
      <div className="skeleton-still" />
      <div className="page">
        <div className="skeleton-line" />
        <div className="skeleton-tile" />
      </div>
    </div>
  );
}

export function ProgressSkeleton() {
  return (
    <div className="page skeleton" aria-hidden>
      <div className="skeleton-line" />
      <div className="skeleton-tile" />
      <div className="skeleton-tile" />
    </div>
  );
}

// The content cannot change during a visit, so only a first load or "Try again" needs the loader.
const route = { loader, ErrorBoundary: ContentError, shouldRevalidate: () => false };
export const libraryRoute = { ...route, HydrateFallback: LibrarySkeleton };
export const progressRoute = { ...route, HydrateFallback: ProgressSkeleton };
export const detailRoute = { ...route, HydrateFallback: DetailSkeleton };
