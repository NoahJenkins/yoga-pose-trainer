import type { z } from "zod";
import { publishedPosesSchema, reviewPosesSchema, safetySchema, type Pose, type SafetyContent } from "./schema";

/** A preview of unapproved clips for the safety review (`npm run review`), or of the test clips (`npm run fixture`). */
export const PREVIEW = import.meta.env.MODE === "review" || import.meta.env.MODE === "fixture";

/** Loads a content file once. A failed load is forgotten, so calling again retries. */
function once<Schema extends z.ZodType>(url: string, schema: Schema) {
  let content: Promise<z.infer<Schema>> | undefined;
  let loaded: z.infer<Schema> | undefined;
  const load = () =>
    (content ??= fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
        return (loaded = schema.parse(await response.json()));
      })
      .catch((error: unknown) => {
        content = undefined;
        throw error;
      }));
  /** The content, when it is already there. */
  return Object.assign(load, { loaded: () => loaded });
}

/** Every published pose, in Wanda's order. */
export const loadPoses: (() => Promise<Pose[]>) & { loaded: () => Pose[] | undefined } = once(
  "/content/poses.json",
  PREVIEW ? reviewPosesSchema : publishedPosesSchema,
);

/** The disclaimer, safety rules, caution badge texts, and flow rules. */
export const loadSafety: () => Promise<SafetyContent> = once("/content/safety.json", safetySchema);
