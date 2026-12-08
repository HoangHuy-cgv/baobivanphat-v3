import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

const script = path.resolve(
  import.meta.dirname,
  "../../scripts/check-features.mjs",
);

const SCREENS = ["sales", "purchase", "money", "inventory", "catalog"];

function screen(opens: string): string {
  return [
    "# Screen",
    "",
    "## Sub-features",
    "",
    "- `sales-open` Open the screen",
    "",
    "## How to get to it (user POV)",
    "",
    "- Sign in and open the sidebar",
    "- Open the route directly",
    "",
    "## Driving it with control-v3",
    "",
    "Preconditions:",
    "",
    "- The app is served and `control-v3 doctor` exits `0` with `usable` true",
    "",
    `- \`node scripts/control-v3.mjs ${opens}\` Drive it`,
    "",
    "- **Proof.** Capture the drive artifacts with their commands and exit codes",
    "",
    "## Gotchas",
    "",
    "- None",
    "",
  ].join("\n");
}

function readme(): string {
  return [
    "# Map",
    "",
    "Read the index before driving the app, then use the matching feature file as the recipe.",
    "",
    "## Baseline preconditions",
    "",
    "- x",
    "",
    "## Driving conventions",
    "",
    "- x",
    "",
    "## Proof and skip reporting",
    "",
    "- x",
    "",
    "## Feature entry contract",
    "",
    "- x",
    "",
    "## Features",
    "",
    ...SCREENS.map((name) => `- [${name}](./${name}.md)`),
    "",
  ].join("\n");
}

function fixtureRoot(mutate?: (dir: string) => void): string {
  const dir = path.join(
    os.tmpdir(),
    `check-features-${process.pid}-${Math.random().toString(36).slice(2)}`,
  );
  const features = path.join(
    dir,
    ".agents",
    "skills",
    "verify-baobivanphat-v3",
    "features",
  );
  mkdirSync(features, { recursive: true });
  writeFileSync(path.join(features, "README.md"), readme());
  for (const name of SCREENS) {
    writeFileSync(
      path.join(features, `${name}.md`),
      screen(`snapshot /${name}`),
    );
  }
  mutate?.(dir);
  return dir;
}

function run(root: string) {
  return spawnSync(process.execPath, [script, root], {
    encoding: "utf8",
    timeout: 60000,
  });
}

describe("check-features golden fixtures", () => {
  it("passes a well-formed map", () => {
    const runResult = run(fixtureRoot());
    expect(runResult.status).toBe(0);
    expect(runResult.stdout).toContain("map shape holds");
  });

  it("fails an empty README with zero H2s", () => {
    const root = fixtureRoot((dir) => {
      const features = path.join(
        dir,
        ".agents",
        "skills",
        "verify-baobivanphat-v3",
        "features",
      );
      writeFileSync(path.join(features, "README.md"), "");
    });
    const runResult = run(root);
    expect(runResult.status).toBe(1);
    expect(`${runResult.stdout}${runResult.stderr}`).toContain("README.md");
  });

  it("fails below the five-screen floor", () => {
    const dir = path.join(os.tmpdir(), `check-features-floor-${process.pid}`);
    const features = path.join(
      dir,
      ".agents",
      "skills",
      "verify-baobivanphat-v3",
      "features",
    );
    mkdirSync(features, { recursive: true });
    writeFileSync(path.join(features, "README.md"), readme());
    writeFileSync(path.join(features, "sales.md"), screen("snapshot /sales"));
    const runResult = run(dir);
    expect(runResult.status).toBe(1);
    expect(`${runResult.stdout}${runResult.stderr}`).toContain(
      "want at least 5",
    );
  });

  it("fails a screen with the wrong H2 shape", () => {
    const root = fixtureRoot((dir) => {
      const features = path.join(
        dir,
        ".agents",
        "skills",
        "verify-baobivanphat-v3",
        "features",
      );
      writeFileSync(
        path.join(features, "sales.md"),
        "# Screen\n\n## Only\n\n- x\n",
      );
    });
    const runResult = run(root);
    expect(runResult.status).toBe(1);
    expect(`${runResult.stdout}${runResult.stderr}`).toContain(
      "want exactly 4",
    );
  });

  it("fails verified-unreachable without Missing:", () => {
    const root = fixtureRoot((dir) => {
      const features = path.join(
        dir,
        ".agents",
        "skills",
        "verify-baobivanphat-v3",
        "features",
      );
      writeFileSync(
        path.join(features, "sales.md"),
        screen("snapshot /sales").replace(
          "- None",
          "- verified-unreachable on this seed",
        ),
      );
    });
    const runResult = run(root);
    expect(runResult.status).toBe(1);
    expect(`${runResult.stdout}${runResult.stderr}`).toContain("Missing:");
  });

  it("fails an internal endpoint leaking into the map", () => {
    const root = fixtureRoot((dir) => {
      const features = path.join(
        dir,
        ".agents",
        "skills",
        "verify-baobivanphat-v3",
        "features",
      );
      writeFileSync(
        path.join(features, "sales.md"),
        screen("snapshot /sales").replace(
          "- None",
          "- calls /api/sales/orders first",
        ),
      );
    });
    const runResult = run(root);
    expect(runResult.status).toBe(1);
    expect(`${runResult.stdout}${runResult.stderr}`).toContain(
      "implementation internal",
    );
  });
});

describe("check-features live repo", () => {
  it("holds on the real feature map", () => {
    const runResult = spawnSync(process.execPath, [script], {
      encoding: "utf8",
      timeout: 60000,
    });
    expect(`${runResult.stdout}${runResult.stderr}`).toContain(
      "map shape holds",
    );
    expect(runResult.status).toBe(0);
  });
});
