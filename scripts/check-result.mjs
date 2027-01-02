// The job `check` of .github/workflows/check.yml. NEEDS has the result and the outputs of every other job. It passes only when each
// of them succeeded, the browser tests that passed in the parts are as many as `rest` counted, and the parts of the clips, each of
// which reports "39 of 156", are every clip. The numbers show on the pull request.
const needs = JSON.parse(process.env.NEEDS);
const names = new Set(["rest", "clips-1", "clips-2", "clips-3", "clips-4", "clips-5", "clips-6", "clips-7", "clips-8", "browser-1", "browser-2", "browser-3", ...Object.keys(needs)]);
const jobs = Object.fromEntries([...names].map((name) => [name, needs[name] ?? { result: "missing" }]));
const partsOf = (kind) => Object.entries(jobs).filter(([name]) => name.startsWith(`${kind}-`));
const parts = partsOf("browser");
const count = (job) => (/^[1-9]\d*$/.test(job?.outputs?.tests ?? "") ? Number(job.outputs.tests) : 0);
const clips = partsOf("clips").map(([name, job]) => [name, ...(/^([1-9]\d*) of ([1-9]\d*)$/.exec(job.outputs?.tests ?? "")?.slice(1).map(Number) ?? [0, 0])]);
const problems = [
  ...Object.entries(jobs).filter(([, job]) => job.result !== "success").map(([name, job]) => `${name}: ${job.result}`),
  ...[["rest", jobs.rest], ...parts].filter(([, job]) => !count(job)).map(([name]) => `${name} did not report its number of browser tests`),
  ...clips.filter(([, some]) => !some).map(([name]) => `${name} did not report its number of clips`),
];
const passed = parts.reduce((sum, [, job]) => sum + count(job), 0);
if (passed !== count(jobs.rest)) problems.push(`${passed} browser tests passed in the parts, but there are ${count(jobs.rest)}`);
const measured = clips.reduce((sum, [, some]) => sum + some, 0);
for (const all of new Set(clips.map(([, , all]) => all))) if (measured !== all) problems.push(`${measured} clips passed in the parts, but there are ${all}`);

for (const problem of problems) console.log(`::error title=Check::${problem}`);
if (problems.length) process.exit(1);
console.log(`::notice title=Browser tests::${parts.map(([name, job]) => `${name}: ${count(job)}`).join(", ")}, total: ${passed}`);
console.log(`::notice title=Clips::${clips.map(([name, some]) => `${name}: ${some}`).join(", ")}, total: ${measured}`);
