export declare function latestConclusions(
  checkRuns: Array<{ name: string; conclusion: string | null; started_at: string; id: number }>,
): Record<string, string>;
