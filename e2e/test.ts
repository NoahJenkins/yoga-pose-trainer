import { readFileSync } from "node:fs";
import { test as base } from "@playwright/test";
import { finished } from "../fixtures/finished";
import { buildContent } from "../src/content/source";

const source = readFileSync("content/poses.md", "utf8");
/** Wanda's text for tests that open certain poses or count all of them. */
export const markdown = finished(source);

/**
 * The `test` of every file here. While content/poses.md holds back a pose, tests still get all poses, because many open
 * one by name. Tests of what learners get set `published`, and must take the poses and their number from
 * /content/poses.json.
 */
export const test = base.extend<{ published: boolean; content: void }>({
  published: [false, { option: true }],
  content: [
    async ({ context, published }, use) => {
      if (!published && markdown !== source) {
        const { poses, safety } = buildContent(markdown, JSON.parse(readFileSync("content/media.json", "utf8")));
        await context.route(/\/content\/poses\.json$/, (route) => route.fulfill({ json: poses }));
        await context.route(/\/content\/safety\.json$/, (route) => route.fulfill({ json: safety }));
      }
      await use();
    },
    { auto: true },
  ],
});
