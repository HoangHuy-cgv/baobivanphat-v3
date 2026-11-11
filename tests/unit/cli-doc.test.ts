import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const skillPath = path.join(root, ".cursor/skills/verify-baobivanphat-v3/SKILL.md");
const scriptPath = path.join(root, "scripts/control-v3.mjs");

const skill = readFileSync(skillPath, "utf8");
const help = execFileSync(process.execPath, [scriptPath, "--help"], {
  encoding: "utf8",
  timeout: 20000,
});

function helpCommands(source: string): string[] {
  const block = source.split("\nCommands\n")[1]?.split("\nOptions\n")[0] ?? "";
  return [...block.matchAll(/^ {2}([a-z][a-z-]*) {2,}\S/gm)]
    .map((match) => match[1] ?? "")
    .filter((word) => word !== "");
}

function invokedCommands(source: string): string[] {
  return [...source.matchAll(/node scripts\/control-v3\.mjs ([a-z][a-z-]*)/g)]
    .map((match) => match[1] ?? "")
    .filter((word) => word !== "");
}

function mentionedCommands(source: string): Set<string> {
  const found = new Set<string>();
  for (const match of source.matchAll(/`([a-z][a-z-]*)(?=[`\s<])/g)) {
    const word = match[1];
    if (word !== undefined) found.add(word);
  }
  return found;
}

describe("control-v3 --help and SKILL.md", () => {
  const commands = helpCommands(help);

  it("offers the commands the skill teaches", () => {
    expect(commands).toEqual(
      expect.arrayContaining(["doctor", "open", "snapshot", "console", "network-log", "maintain"]),
    );
  });

  it("documents every command it offers", () => {
    const mentioned = new Set([...mentionedCommands(skill), ...invokedCommands(skill)]);
    const undocumented = commands.filter((command) => !mentioned.has(command));
    expect(undocumented).toEqual([]);
  });

  it("never documents an invocation the CLI does not offer", () => {
    const unknown = invokedCommands(skill).filter((command) => !commands.includes(command));
    expect(unknown).toEqual([]);
  });
});
