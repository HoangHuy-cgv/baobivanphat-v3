// A pull request body must carry the confirmed done-check, a job type, and an
// artifact that names the target. The template is prose; this script is the
// gate. It fails when the two lines a reviewer needs are missing or empty, when
// the evidence is only a self-report, or when the type-specific proof is absent.

import { pathToFileURL } from "node:url";

const TYPES = new Set([
  "bug-fix",
  "feature",
  "perf",
  "refactor",
  "docs",
  "ci",
  "investigation",
]);

const REQUIRED = [
  { label: "Điều kiện đúng đã chốt", min: 10 },
  { label: "Loại", min: 2 },
  { label: "Bằng chứng", min: 10 },
];

const INTERACTION = "PR này đổi màn hình hoặc hành vi";
const NO_INTERACTION = "PR này không đổi tương tác";

const TARGET_PATTERNS = [
  /\bexit(?:\s*[:=]\s*|\s+)\d+\b/i,
  /\bhttps?:\/\/\S+/i,
  /(?:Shared\/artifacts|\.audit\/evidence|\.audit\/playwright)\S*/i,
  /\b(?:pnpm test:e2e|control-v3|gh pr view|gh run view|vitest run)\b/i,
  /!\[[^\]]*\]\([^)]+\)/,
  /\bhttp\s*=\s*\d{3}\b/i,
];

function lineValue(lines, label) {
  const line = lines.find((candidate) =>
    candidate.replace(/^[-*]\s*/, "").startsWith(label),
  );
  if (line === undefined) return null;
  const at = line.indexOf(":");
  return at === -1 ? "" : line.slice(at + 1).trim();
}

function ticked(lines, needle) {
  const line = lines.find((candidate) => candidate.includes(needle));
  return line !== undefined && /\[[xX]\]/.test(line);
}

function namesTarget(evidence) {
  return TARGET_PATTERNS.some((pattern) => pattern.test(evidence));
}

export function checkEvidence(body, { ui = false } = {}) {
  const text = String(body ?? "");
  const lines = text.split(/\r?\n/);
  const failures = [];

  for (const { label, min } of REQUIRED) {
    const value = lineValue(lines, label);
    if (value === null) {
      failures.push(`thiếu dòng "- ${label}: ..." trong thân PR`);
    } else if (value.length < min) {
      failures.push(`dòng "${label}" chưa có nội dung thật`);
    }
  }

  const type = lineValue(lines, "Loại") ?? "";
  if (type !== "" && !TYPES.has(type)) {
    failures.push(
      `"Loại" phải là một trong: ${[...TYPES].join(", ")}`,
    );
  }

  const evidence = lineValue(lines, "Bằng chứng") ?? "";
  if (evidence.length >= 10 && !namesTarget(evidence)) {
    failures.push(
      'dòng "Bằng chứng" phải nêu target thật: exit code, URL, artifact path, ảnh, control-v3, hoặc gh/vitest output; self-report không đủ',
    );
  }

  if (type === "bug-fix") {
    for (const label of ["Repro trước", "Sau"]) {
      const value = lineValue(lines, label);
      if (value === null) {
        failures.push(`bug-fix thiếu dòng "- ${label}: ..."`);
      } else if (value.length < 10) {
        failures.push(`dòng "${label}" chưa có nội dung thật`);
      }
    }
  }

  if (type === "perf") {
    const value = lineValue(lines, "Số đo");
    if (value === null) {
      failures.push('perf thiếu dòng "- Số đo: trước → sau (cùng harness)"');
    } else if (!/\d/.test(value) || !/(?:→|->)/.test(value)) {
      failures.push('dòng "Số đo" phải có dạng "trước → sau" với số');
    }
  }

  if (type === "refactor") {
    const value = lineValue(lines, "Pin");
    if (value === null) {
      failures.push('refactor thiếu dòng "- Pin: hành vi được giữ nguyên"');
    } else if (value.length < 10) {
      failures.push('dòng "Pin" chưa có nội dung thật');
    }
  }

  if (ui) {
    const beforeAfter = lineValue(lines, "Trước/Sau");
    if (beforeAfter === null) {
      failures.push('thiếu dòng "- Trước/Sau: ảnh trước và sau"');
    } else if (beforeAfter.length < 10) {
      failures.push('dòng "Trước/Sau" chưa có nội dung');
    }
    if (!ticked(lines, INTERACTION)) {
      failures.push("chưa tick ô đổi tương tác (PR này đổi màn hình hoặc hành vi)");
    }
  } else if (!ticked(lines, NO_INTERACTION)) {
    failures.push("chưa tick ô không đổi tương tác");
  }

  return failures;
}

function main() {
  const body = process.env.PR_BODY ?? "";
  const ui = process.env.PR_UI === "true";
  const failures = checkEvidence(body, { ui });

  if (failures.length > 0) {
    for (const failure of failures) console.error(`::error::${failure}`);
    process.exit(1);
  }
  console.log(
    `evidence OK: confirmed done-check + type + target${ui ? " + interaction review" : ""}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
