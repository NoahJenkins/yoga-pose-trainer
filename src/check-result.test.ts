import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

interface Job { result: string; outputs: { tests?: string } }
const job = (tests: string, result = "success"): Job => ({ result, outputs: { tests } });
const good: Record<string, Job> = { rest: job("228"), "clips-1": job("20 of 155"), "clips-2": job("20 of 155"), "clips-3": job("20 of 155"), "clips-4": job("19 of 155"), "clips-5": job("19 of 155"), "clips-6": job("19 of 155"), "clips-7": job("19 of 155"), "clips-8": job("19 of 155"), "browser-1": job("76"), "browser-2": job("80"), "browser-3": job("72") };
const verdict = (needs: Record<string, Job>) => spawnSync(process.execPath, ["scripts/check-result.mjs"], { encoding: "utf8", env: { ...process.env, NEEDS: JSON.stringify(needs) } });

it("passes when every job passed, and shows the number of browser tests and clips of each part", () => {
  const { status, stdout } = verdict(good);
  expect(stdout).toBe("::notice title=Browser tests::browser-1: 76, browser-2: 80, browser-3: 72, total: 228\n::notice title=Clips::clips-1: 20, clips-2: 20, clips-3: 20, clips-4: 19, clips-5: 19, clips-6: 19, clips-7: 19, clips-8: 19, total: 155\n");
  expect(status).toBe(0);
});

it.each(Object.keys(good))("fails when %s did not pass, or did not say how much it checked", (name) => {
  const { outputs } = good[name]!;
  const bad: Job[] = ["failure", "cancelled", "skipped"].map((result) => ({ result, outputs }));
  bad.push({ result: "success", outputs: {} });
  if (name.startsWith("clips")) bad.push(...["", "20", "0 of 155", "18 of 155", "21 of 155", "20 of 154", "20 of 156"].map((other) => job(other)));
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
  // Each part once: 1/8 to 8/8 of the clips, and 1/3 to 3/3 of the browser tests.
  const parts = [...workflow.matchAll(/^ {6}PART: (\d)\/(\d)$/gm)].map(([, part, all]) => [Number(part), Number(all)]);
  expect(parts).toEqual([[1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8], [7, 8], [8, 8], [1, 3], [2, 3], [3, 3]]);
});
