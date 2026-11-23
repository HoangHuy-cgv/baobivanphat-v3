import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const script = path.join(root, "scripts/check-pr-body.mjs");
const body = "## Target\n\nx\n\n## Verification\n\ny\n\n## Evidence\n\nz\n";

function run(title: string | undefined, text = body) {
  const env: NodeJS.ProcessEnv = { ...process.env, PR_BODY: text };
  delete env.PR_TITLE;
  if (title !== undefined) env.PR_TITLE = title;
  return spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8", env });
}

describe("check-pr-body", () => {
  it("rejects a Vietnamese title", () => {
    const result = run("fix: sửa lỗi ngày tháng trên màn hình");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("must be English");
  });

  it("accepts a title that quotes a label in a code span", () => {
    expect(run("feat(sales): rename the `Chốt đơn` button").status).toBe(0);
  });

  it("accepts an English title and says it checked it", () => {
    const result = run("chore(gates): check the PR title for English");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("English title");
  });

  it("says so when no title is given", () => {
    expect(run(undefined).stdout).toContain("title not given");
  });

  it("rejects a body without the Evidence section", () => {
    expect(run("chore: x", "## Target\n\nx\n\n## Verification\n\ny\n").status).toBe(1);
  });

  it("rejects a host-local evidence path", () => {
    const result = run("chore: x", "## Target\n\nx\n\n## Verification\n\ny\n\n## Evidence\n\n/home/ubuntu/.openmausbot/workspaces/x/evidence/a.png\n");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("host-local path");
  });

  it("accepts a CI artifact name and a repo-relative path", () => {
    const result = run("chore: x", "## Target\n\nx\n\n## Verification\n\ny\n\n## Evidence\n\ne2e-screenshots-1; docs/features/inventory.md\n");
    expect(result.status).toBe(0);
  });
});
