// The merge job refuses a head until the checks on it say green. A rerun on the
// same head, for example after the pull request body was fixed, adds a second
// check run for the same name and SHA. Only the newest run of a name is a
// verdict: an older failure followed by a success must not block the merge.

const VOTED = new Set(["check", "evidence"]);

function isVerdict(run) {
  return run.conclusion !== null && run.conclusion !== "cancelled" && run.conclusion !== "skipped";
}

function isNewer(run, current) {
  const a = Date.parse(run.started_at ?? "");
  const b = Date.parse(current.started_at ?? "");
  if (a !== b) return a > b;
  return Number(run.id) > Number(current.id);
}

export function latestConclusions(checkRuns) {
  const latest = new Map();
  for (const run of checkRuns) {
    if (!VOTED.has(run.name) && !run.name.startsWith("browser")) continue;
    if (!isVerdict(run)) continue;
    const current = latest.get(run.name);
    if (!current || isNewer(run, current)) latest.set(run.name, run);
  }

  const conclusions = {};
  for (const name of ["check", "evidence"]) {
    conclusions[name] = latest.get(name)?.conclusion ?? "skipped";
  }
  for (const name of [...latest.keys()].filter((name) => name.startsWith("browser")).sort()) {
    conclusions[name] = latest.get(name).conclusion;
  }
  return conclusions;
}

function main() {
  let payload = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    payload += chunk;
  });
  process.stdin.on("end", () => {
    let checkRuns;
    try {
      checkRuns = JSON.parse(payload).check_runs;
    } catch {
      checkRuns = undefined;
    }
    if (!Array.isArray(checkRuns)) {
      console.error("merge-gate: stdin must be the JSON body of a check-runs response");
      process.exit(1);
    }
    console.log(JSON.stringify(latestConclusions(checkRuns)));
  });
}

main();
