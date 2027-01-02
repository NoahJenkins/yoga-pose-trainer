import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

interface Job { result: string; outputs: { tests?: string } }
const job = (tests: string, result = "success"): Job => ({ result, outputs: { tests } });
const good: Record<string, Job> = { rest: job("228"), "clips-1": job("39 of 155"), "clips-2": job("39 of 155"), "clips-3": job("39 of 155"), "clips-4": job("38 of 155"), "browser-1": job("76"), "browser-2": job("80"), "browser-3": job("72") };
const verdict = (needs: Record<string, Job>) => spawnSync(process.execPath, ["scripts/check-result.mjs"], { encoding: "utf8", env: { ...process.env, NEEDS: JSON.stringify(needs) } });

it("passes when every job passed, and shows the number of browser tests and clips of each part", () => {
  const { status, stdout } = verdict(good);
  expect(stdout).toBe("::notice title=Browser tests::browser-1: 76, browser-2: 80, browser-3: 72, total: 228\n::notice title=Clips::clips-1: 39, clips-2: 39, clips-3: 39, clips-4: 38, total: 155\n");
  expect(status).toBe(0);
});

it.each(Object.keys(good))("fails when %s did not pass, or did not say how much it checked", (name) => {
  const { outputs } = good[name]!;
  const bad: Job[] = ["failure", "cancelled", "skipped"].map((result) => ({ result, outputs }));
  bad.push({ result: "success", outputs: {} });
  if (name.startsWith("clips")) bad.push(...["", "39", "0 of 155", "37 of 155", "40 of 155", "39 of 154", "39 of 156"].map((other) => job(other)));
  else {
    const tests = Number(outputs.tests);
    bad.push(...["", "0", "-1", String(tests - 1), String(tests + 1)].map((other) => job(other)));
  }
  for (const other of bad) {
    const { status, stdout } = verdict({ ...good, [name]: other });
    expect(stdout, JSON.stringify(other)).toMatch(/^::error/);
    expect(status).toBe(1);
  }
});

it.each(Object.keys(good))("fails when %s is missing", (name) => {
  const { status, stdout } = verdict(Object.fromEntries(Object.entries(good).filter(([other]) => other !== name)));
  expect(stdout).toContain(`::error title=Check::${name}: missing\n`);
  expect(status).toBe(1);
});

it("waits for every job of the workflow, also after a failed one", () => {
  const workflow = readFileSync(".github/workflows/check.yml", "utf8");
  const jobs = [...workflow.slice(workflow.indexOf("\njobs:")).matchAll(/^ {2}([\w-]+):$/gm)].map(([, name]) => name);
  expect(jobs).toEqual([...Object.keys(good), "check"]);
  expect(workflow).toContain(`\n  check:\n    needs: [${Object.keys(good).join(", ")}]\n`);
  expect(workflow).toMatch(/\n {4}if: always\(\)\n/);
  // Each part once: 1/4 to 4/4 of the clips, and 1/3 to 3/3 of the browser tests.
  const parts = [...workflow.matchAll(/^ {6}PART: (\d)\/(\d)$/gm)].map(([, part, all]) => [Number(part), Number(all)]);
  expect(parts).toEqual([[1, 4], [2, 4], [3, 4], [4, 4], [1, 3], [2, 3], [3, 3]]);
});
