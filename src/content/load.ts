import type { z } from "zod";
import { publishedPosesSchema, safetySchema, type Pose, type SafetyContent } from "./schema";

/** Loads a content file once. A failed load is forgotten, so calling again retries. */
function once<Schema extends z.ZodType>(url: string, schema: Schema) {
  let content: Promise<z.infer<Schema>> | undefined;
  return () =>
    (content ??= fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
        return schema.parse(await response.json());
      })
      .catch((error: unknown) => {
        content = undefined;
        throw error;
      }));
}

/** Every published pose, in Wanda's order. */
export const loadPoses: () => Promise<Pose[]> = once("/content/poses.json", publishedPosesSchema);

/** The disclaimer, safety rules, caution badge texts, and flow rules. */
export const loadSafety: () => Promise<SafetyContent> = once("/content/safety.json", safetySchema);
