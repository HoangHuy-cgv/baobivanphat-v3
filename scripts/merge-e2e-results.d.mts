export interface E2eSpec {
  file: string;
  sha256?: string;
}

export interface E2eTest {
  file: string;
  title: string;
  status: string;
  durationMs: number;
}

export interface E2eResults {
  schema: number;
  commit: string;
  commitDirty: boolean;
  startedAt: string;
  durationMs: number;
  stats: { expected: number; unexpected: number; skipped: number; flaky: number };
  specs: E2eSpec[];
  tests: E2eTest[];
}

export declare function mergeResults(shards: E2eResults[]): E2eResults;
