import { useEffect, type RefObject } from "react";
import { useLocation } from "react-router";

let firstScreen = true;

/** Names the browser tab and, after a route change, moves focus to the heading for screen readers. */
export function useScreen(title: string, heading: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title === "Yoga Pose Trainer" ? title : `${title} · Yoga Pose Trainer`;
    // On the first load, focus stays at the top so that the skip link comes first.
    if (!firstScreen) heading.current?.focus({ preventScroll: true });
    firstScreen = false;
  }, [title, pathname, heading]);
}
