#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkEvidence } from "./check-pr-evidence.mjs";

const UI_PATH_PATTERN = /^(?:src\/modules\/[^/]+\/views\/|app\/|public\/)/;

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, {
    cwd: options.cwd ?? process.cwd(),
    input: options.input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

export function detectUiChange(changedFiles) {
  return changedFiles.some((file) => UI_PATH_PATTERN.test(file.trim()));
}

export function findContaminatingFeatureBranches({ base, branch, cwd }) {
  if (base !== "main") return [];
  const refsRaw = run(
    "git",
    ["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin/feat/"],
    { cwd },
  );
  const refs = refsRaw.split(/\r?\n/).filter(Boolean);
  const contaminated = [];
  for (const ref of refs) {
    if (ref === `origin/${branch}`) continue;
    const aheadCount = Number(
      run("git", ["rev-list", "--count", `origin/${base}..${ref}`], { cwd }) || "0",
    );
    if (aheadCount <= 0) continue;
    const isAnc = spawnSync("git", ["merge-base", "--is-ancestor", ref, "HEAD"], {
      cwd,
      stdio: "ignore",
    });
    if (isAnc.status === 0) {
      contaminated.push({ ref, aheadCount });
    }
  }
  return contaminated;
}

export function hasMatchingCheckStamp({ cwd, requiredMode }) {
  const dirty = run("git", ["status", "--porcelain", "--untracked-files=no"], { cwd });
  if (dirty) return false;
  const head = run("git", ["rev-parse", "HEAD"], { cwd });
  const gitDir = run("git", ["rev-parse", "--git-dir"], { cwd });
  const stampPath = path.resolve(cwd, gitDir, "check-pass-sha");
  if (!existsSync(stampPath)) return false;
  const [stampedHead = "", stampedMode = ""] = readFileSync(stampPath, "utf8")
    .trim()
    .split(/\r?\n/);
  if (stampedHead !== head) return false;
  if (requiredMode === "docs-only") {
    return stampedMode === "full" || stampedMode === "docs-only";
  }
  return stampedMode === "full";
}

function ensureCleanCheckGate({ cwd, type }) {
  const requiredMode = type === "docs" ? "docs-only" : "full";
  if (hasMatchingCheckStamp({ cwd, requiredMode })) return;
  const args = ["scripts/check.mjs"];
  if (requiredMode === "docs-only") args.push("--docs-only");
  console.error(
    `pr-open: chưa có dấu pnpm check (${requiredMode}) xanh cho HEAD hiện tại — đang chạy tự động...`,
  );
  const res = spawnSync(process.execPath, args, { cwd, stdio: "inherit" });
  if (res.status !== 0) {
    console.error("pr-open: cổng kiểm tra thất bại, hủy mở PR.");
    process.exit(1);
  }
}

export function buildPrBody(opts) {
  const lines = [
    "## Bằng chứng (cho người không đọc code)",
    "",
    `- Điều kiện đúng đã chốt với Huy (từ brief): ${opts.doneCheck}`,
    `- Loại: ${opts.type}`,
    `- Bằng chứng: ${opts.evidence}`,
  ];
  if (opts.repro) lines.push(`- Repro trước: ${opts.repro}`);
  if (opts.after) lines.push(`- Sau: ${opts.after}`);
  if (opts.metric) lines.push(`- Số đo: ${opts.metric}`);
  if (opts.pin) lines.push(`- Pin: ${opts.pin}`);
  if (opts.ui) {
    lines.push(`- Trước/Sau: ${opts.beforeAfter}`);
  }
  lines.push(
    "",
    "## Tương tác",
    "",
    opts.ui
      ? "- [x] PR này đổi màn hình hoặc hành vi người dùng → đã có ảnh trước/sau, và thêm nhãn `ui-reviewed` sau khi Huy xem."
      : "- [ ] PR này đổi màn hình hoặc hành vi người dùng → đã có ảnh trước/sau, và thêm nhãn `ui-reviewed` sau khi Huy xem.",
    opts.ui
      ? "- [ ] PR này không đổi tương tác."
      : "- [x] PR này không đổi tương tác.",
    "",
  );
  return lines.join("\n");
}

function parseArgs(argv) {
  const opts = {
    title: "",
    type: "",
    doneCheck: "",
    evidence: "",
    beforeAfter: "",
    repro: "",
    after: "",
    metric: "",
    pin: "",
    base: "main",
    ui: null,
    draft: false,
    autoMerge: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        console.error(`Missing value for ${arg}`);
        process.exit(2);
      }
      return argv[++i];
    };
    switch (arg) {
      case "--title":
        opts.title = next();
        break;
      case "--type":
        opts.type = next();
        break;
      case "--done-check":
        opts.doneCheck = next();
        break;
      case "--evidence":
        opts.evidence = next();
        break;
      case "--before-after":
        opts.beforeAfter = next();
        break;
      case "--repro":
        opts.repro = next();
        break;
      case "--after":
        opts.after = next();
        break;
      case "--metric":
        opts.metric = next();
        break;
      case "--pin":
        opts.pin = next();
        break;
      case "--base":
        opts.base = next();
        break;
      case "--ui":
        opts.ui = true;
        break;
      case "--no-ui":
        opts.ui = false;
        break;
      case "--draft":
        opts.draft = true;
        break;
      case "--auto-merge":
        opts.autoMerge = true;
        break;
      case "--dry-run":
        opts.dryRun = true;
        break;
      case "--help":
      case "-h":
        console.log(
          [
            "Usage: node scripts/pr-open.mjs --title <title> --type <type> --done-check <text> --evidence <target>",
            "  [--before-after <text>] [--repro <text>] [--after <text>] [--metric <text>] [--pin <text>]",
            "  [--ui | --no-ui] [--base main] [--draft] [--auto-merge] [--dry-run]",
          ].join("\n"),
        );
        process.exit(0);
        break;
      default:
        console.error(`Unknown argument: ${arg}`);
        process.exit(2);
    }
  }
  return opts;
}

function repoSlugFromOrigin(cwd) {
  const remote = run("git", ["remote", "get-url", "origin"], { cwd });
  const match = /github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/.exec(remote);
  if (!match) throw new Error(`Unsupported origin remote: ${remote}`);
  return match[1];
}

function main() {
  const cwd = process.cwd();
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.title && !opts.dryRun) {
    console.error("Missing required --title");
    process.exit(2);
  }
  if (opts.ui === null) {
    const diffOut = run("git", ["diff", "--name-only", `origin/${opts.base}...HEAD`], { cwd });
    opts.ui = detectUiChange(diffOut.split(/\r?\n/));
  }

  const body = buildPrBody(opts);
  const failures = checkEvidence(body, { ui: opts.ui, root: cwd, requireTracked: true });
  if (failures.length > 0) {
    for (const failure of failures) console.error(`pr-open validation failed: ${failure}`);
    process.exit(1);
  }

  if (opts.dryRun) {
    console.log(`UI=${opts.ui}`);
    console.log(body);
    return;
  }

  const branch = run("git", ["branch", "--show-current"], { cwd });
  if (!branch || branch === opts.base) {
    console.error(`Refusing to open PR from base branch (${branch || "detached"})`);
    process.exit(1);
  }
  const contaminated = findContaminatingFeatureBranches({ base: opts.base, branch, cwd });
  if (contaminated.length > 0) {
    const names = contaminated.map((c) => `${c.ref} (+${c.aheadCount} commits)`).join(", ");
    console.error(
      `pr-open validation failed: nhánh ${branch} đang chứa commit từ nhánh feature chưa merge vào ${opts.base}: ${names}. Hãy cắt nhánh từ origin/${opts.base} (hoặc truyền --base <nhánh>).`,
    );
    process.exit(1);
  }
  ensureCleanCheckGate({ cwd, type: opts.type });
  const repoSlug = repoSlugFromOrigin(cwd);

  const existingRaw = run(
    "gh",
    ["pr", "list", "--repo", repoSlug, "--head", branch, "--state", "open", "--json", "number,url"],
    { cwd },
  );
  const existing = JSON.parse(existingRaw || "[]");

  let prNumber = "";
  let prUrl = "";

  if (existing.length > 0) {
    prNumber = String(existing[0].number);
    prUrl = existing[0].url;
    run(
      "gh",
      ["api", `repos/${repoSlug}/pulls/${prNumber}`, "-X", "PATCH", "--input", "-"],
      { cwd, input: JSON.stringify({ title: opts.title, body }) },
    );
    console.log(`PR_ACTION=updated`);
  } else {
    const createArgs = [
      "pr",
      "create",
      "--repo",
      repoSlug,
      "--base",
      opts.base,
      "--title",
      opts.title,
      "--body-file",
      "-",
    ];
    if (opts.draft) createArgs.push("--draft");
    prUrl = run("gh", createArgs, { cwd, input: body });
    const numMatch = /\/pull\/(\d+)$/.exec(prUrl);
    prNumber = numMatch ? numMatch[1] : "";
    console.log(`PR_ACTION=created`);
  }

  console.log(`PR_NUMBER=${prNumber}`);
  console.log(`PR_URL=${prUrl}`);

  if (opts.autoMerge && !opts.draft && prNumber) {
    try {
      run(
        "gh",
        ["pr", "merge", prNumber, "--repo", repoSlug, "--auto", "--squash", "--delete-branch"],
        { cwd },
      );
      console.log("AUTO_MERGE=enabled");
    } catch (err) {
      const msg = (err.stderr || err.message || "").toString().trim().split(/\r?\n/)[0];
      console.log(`AUTO_MERGE=unavailable (${msg})`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
