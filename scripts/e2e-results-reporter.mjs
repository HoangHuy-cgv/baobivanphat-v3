// #e2e-results: every run writes one file stating when it began, its commit, the sha256 of each
// spec it loaded, its tests, and what each test cost.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function relative(root, file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function sha256(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

const root = path.resolve(import.meta.dirname, "..");

export default class E2eResultsReporter {
  constructor(options = {}) {
    const outputFile = options.outputFile;
    if (typeof outputFile !== "string" || outputFile === "") {
      throw new Error("e2e results reporter needs an outputFile option");
    }
    this.outputFile = outputFile;
  }

  onBegin(_config, suite) {
    const commit = process.env.E2E_COMMIT ?? "";
    const dirty = process.env.E2E_DIRTY ?? "";
    const startedAt = process.env.E2E_STARTED_AT ?? "";
    if (commit === "") {
      throw new Error("E2E_COMMIT is empty; run the suite through `pnpm test:e2e`");
    }
    if (dirty !== "true" && dirty !== "false") {
      throw new Error(`E2E_DIRTY is "${dirty}", not "true" or "false"; run the suite through \`pnpm test:e2e\``);
    }
    if (startedAt === "") {
      throw new Error("E2E_STARTED_AT is empty; run the suite through `pnpm test:e2e`");
    }
    this.rootDir = root;
    this.file = path.resolve(root, this.outputFile);
    this.commit = commit;
    this.commitDirty = dirty === "true";
    this.startedAt = new Date(startedAt);
    this.suite = suite;
    // The spec bytes are read once, before any test runs, so the file can prove which bytes this
    // run actually loaded.
    this.specs = [...new Set(suite.allTests().map((test) => relative(root, test.location.file)))]
      .sort()
      .map((file) => ({ file, sha256: sha256(path.resolve(root, file)) }));
  }

  onEnd(result) {
    if (!this.suite) return;
    const all = this.suite.allTests();
    const tests = all.map((test) => {
      const last = test.results.at(-1);
      return {
        file: relative(this.rootDir, test.location.file),
        title: test.title,
        status: last?.status ?? "skipped",
        durationMs: Math.round(last?.duration ?? 0),
      };
    });
    const stats = { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
    for (const test of all) stats[test.outcome()] += 1;
    const payload = {
      schema: 2,
      commit: this.commit,
      commitDirty: this.commitDirty,
      startedAt: this.startedAt.toISOString(),
      durationMs: Math.round(result.duration),
      stats,
      specs: this.specs,
      tests,
    };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(
      `e2e results: ${tests.length} tests over ${this.specs.length} specs, ${result.status}, commit ${this.commit.slice(0, 12)} -> ${relative(this.rootDir, this.file)}`,
    );
  }
}
