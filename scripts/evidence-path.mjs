import path from "node:path";

export const EVIDENCE_DIR = ".audit/evidence";
export const TEST_RESULTS_DIR = "test-results";

export function evidencePath(...segments) {
  return path.posix.join(EVIDENCE_DIR, ...segments);
}
