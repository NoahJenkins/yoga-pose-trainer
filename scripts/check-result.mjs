// The job `check` of .github/workflows/check.yml. NEEDS has the result and the outputs of every other job. It passes only when each
// of them succeeded and the browser tests that passed in the parts are as many as `rest` counted. The numbers show on the pull request.
const { rest, ...parts } = JSON.parse(process.env.NEEDS);
const count = (job) => (/^[1-9]\d*$/.test(job?.outputs?.tests ?? "") ? Number(job.outputs.tests) : 0);
const problems = Object.entries({ rest, ...parts }).flatMap(([name, job]) => [
  ...(job?.result === "success" ? [] : [`${name}: ${job?.result ?? "missing"}`]),
  ...(count(job) ? [] : [`${name} did not report its number of browser tests`]),
]);
const passed = Object.values(parts).reduce((sum, job) => sum + count(job), 0);
if (passed !== count(rest)) problems.push(`${passed} browser tests passed in the parts, but there are ${count(rest)}`);

for (const problem of problems) console.log(`::error title=Check::${problem}`);
if (problems.length) process.exit(1);
console.log(`::notice title=Browser tests::${Object.entries(parts).map(([name, job]) => `${name}: ${count(job)}`).join(", ")}, total: ${passed}`);
