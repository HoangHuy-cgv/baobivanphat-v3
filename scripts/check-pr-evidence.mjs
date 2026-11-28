// A pull request body must carry the confirmed done-check and one artifact.
//
// The template is prose; this script is the gate. It fails when the two lines a
// reviewer needs are missing or empty, when the before/after line is empty for a
// pull request that changes an interaction, or when the matching interaction
// checkbox is not ticked. The workflow passes the body and the scope's ui output.

import { pathToFileURL } from "node:url";

const REQUIRED = [
  { label: "Điều kiện đúng đã chốt", min: 10 },
  { label: "Bằng chứng", min: 10 },
];

const INTERACTION = "đổi màn hình hoặc hành vi";
const NO_INTERACTION = "không đổi tương tác";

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
    `evidence OK: confirmed done-check + one artifact${ui ? " + interaction review" : ""}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
