import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const script = path.join(root, "scripts/check-main.mjs");
const temps: string[] = [];
const identity = {
  GIT_AUTHOR_NAME: "Builder",
  GIT_AUTHOR_EMAIL: "builder@example.com",
  GIT_COMMITTER_NAME: "Builder",
  GIT_COMMITTER_EMAIL: "builder@example.com",
};

afterEach(() => {
  while (temps.length > 0) {
    const dir = temps.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function repo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "check-main-"));
  temps.push(dir);
  const git = (...args: string[]) => {
    const result = spawnSync("git", args, { cwd: dir, encoding: "utf8", env: { ...process.env, ...identity } });
    if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
    return result.stdout.trim();
  };
  git("init", "--quiet", "--initial-branch=main");
  const tree = git("mktree");
  const commit = (message: string, parents: string[] = []) =>
    git("commit-tree", tree, ...parents.flatMap((parent) => ["-p", parent]), "-m", message);
  const point = (sha: string) => git("update-ref", "refs/remotes/origin/main", sha);
  return { dir, commit, point };
}

function run(dir: string) {
  return spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
}

describe("check-main.mjs", () => {
  it("fails when a direct commit is the tip of origin/main", () => {
    const fixture = repo();
    fixture.point(fixture.commit("chore: fix the wording by hand"));
    const result = run(fixture.dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("no pull request reference");
  });

  it("passes when the tip is a squash commit carrying its pull request reference", () => {
    const fixture = repo();
    fixture.point(fixture.commit("chore(gates): add the direct-commit check (#72)"));
    const result = run(fixture.dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("squash commit");
  });

  it("passes when the tip is a merge commit", () => {
    const fixture = repo();
    const base = fixture.commit("chore: base");
    const side = fixture.commit("chore: side", [base]);
    fixture.point(fixture.commit("Merge pull request #70 from HoangHuy-cgv/chore/side", [side, base]));
    const result = run(fixture.dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("merge commit");
  });

  it("skips when origin/main is absent", () => {
    const fixture = repo();
    const result = run(fixture.dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("skipped");
  });

  it("checks the ref named by BASE_MOVED_REF", () => {
    const fixture = repo();
    const base = fixture.commit("chore: base");
    fixture.point(base);
    fixture.point(fixture.commit("chore: another", [base]));
    const result = spawnSync(process.execPath, [script], {
      cwd: fixture.dir,
      encoding: "utf8",
      env: { ...process.env, BASE_MOVED_REF: "refs/remotes/origin/main" },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("direct commit");
  });
});
