// The job `check` of .github/workflows/check.yml. NEEDS has the result and the outputs of every other job. It passes only when each
// of them succeeded and the browser tests that passed in the parts are as many as `rest` counted. The numbers show on the pull request.
const needs = JSON.parse(process.env.NEEDS);
const names = new Set(["rest", "clips", "browser-1", "browser-2", "browser-3", ...Object.keys(needs)]);
const jobs = Object.fromEntries([...names].map((name) => [name, needs[name] ?? { result: "missing" }]));
const parts = Object.entries(jobs).filter(([name]) => name.startsWith("browser-"));
const count = (job) => (/^[1-9]\d*$/.test(job?.outputs?.tests ?? "") ? Number(job.outputs.tests) : 0);
const problems = [
  ...Object.entries(jobs).filter(([, job]) => job.result !== "success").map(([name, job]) => `${name}: ${job.result}`),
  ...[["rest", jobs.rest], ...parts].filter(([, job]) => !count(job)).map(([name]) => `${name} did not report its number of browser tests`),
];
const passed = parts.reduce((sum, [, job]) => sum + count(job), 0);
if (passed !== count(jobs.rest)) problems.push(`${passed} browser tests passed in the parts, but there are ${count(jobs.rest)}`);

for (const problem of problems) console.log(`::error title=Check::${problem}`);
if (problems.length) process.exit(1);
console.log(`::notice title=Browser tests::${parts.map(([name, job]) => `${name}: ${count(job)}`).join(", ")}, total: ${passed}`);
