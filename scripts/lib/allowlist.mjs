export const ALLOWLIST_HEADER = ["entry", "reason", "owner", "expires"];

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function realDate(value) {
  if (!DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseAllowlist(text, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const problems = [];
  const rows = [];
  const lines = text.split("\n");
  const header = (lines[0] ?? "").split("\t").map((cell) => cell.trim());
  if (header.join("\t") !== ALLOWLIST_HEADER.join("\t")) {
    problems.push(`header is "${header.join("\t")}", expected "${ALLOWLIST_HEADER.join("\t")}"`);
  }
  lines.slice(1).forEach((line, index) => {
    if (line.trim() === "") return;
    const lineNumber = index + 2;
    const cells = line.split("\t");
    if (cells.length !== ALLOWLIST_HEADER.length) {
      problems.push(`line ${lineNumber}: expected ${ALLOWLIST_HEADER.length} columns, found ${cells.length}`);
      return;
    }
    const [entry, reason, owner, expires] = cells.map((cell) => cell.trim());
    if (entry === "") problems.push(`line ${lineNumber}: entry is empty`);
    if (reason.length < 10) problems.push(`line ${lineNumber}: "${entry}" reason is ${reason.length} characters, needs 10`);
    if (owner === "") problems.push(`line ${lineNumber}: "${entry}" has no owner`);
    if (expires === "") {
      problems.push(`line ${lineNumber}: "${entry}" has no expiry; use "-" for none`);
    } else if (expires !== "-") {
      if (!realDate(expires)) problems.push(`line ${lineNumber}: "${entry}" expiry "${expires}" is not a YYYY-MM-DD date or "-"`);
      else if (expires < today) problems.push(`line ${lineNumber}: "${entry}" expired on ${expires}`);
    }
    rows.push({ entry, reason, owner, expires, line: lineNumber });
  });
  return { rows, problems };
}
