/** Checks the size of everything in the production build against docs/ARCHITECTURE.md: npm run build && npm run check:budgets */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { checkBuild } from "../src/content/budgets.ts";

const dist = join(import.meta.dirname, "../dist");
if (!existsSync(dist)) throw new Error("There is no build: run npm run build first");
const { sizes, problems } = checkBuild(dist);
console.log(sizes.join("\n"));
if (problems.length) {
  console.error(`\n${problems.join("\n")}`);
  process.exit(1);
}
