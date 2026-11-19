import type { CheckRun } from "./merge-when-green.mjs";

export declare function proven(input: {
  sha: string;
  pulls: unknown;
  mergedTree: string | undefined;
  headTree: string | undefined;
  checkRuns: CheckRun[] | undefined;
  required: string[];
}): { proven: boolean; reason: string };
