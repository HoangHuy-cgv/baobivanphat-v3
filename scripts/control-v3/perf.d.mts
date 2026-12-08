export declare const INP_GOOD_MS: number;

export declare const INP_NEEDS_IMPROVEMENT_MS: number;

export declare const PROGRESS_LIMIT_MS: number;

export declare const ATTENTION_LIMIT_MS: number;

export declare const MIN_REPETITIONS: number;

export declare const THRESHOLD_SOURCES: string[];

export declare function percentile(samples: number[], rank: number): number;

export interface LatencySummary {
  n: number;
  min: number;
  p50: number;
  p75: number;
  max: number;
}

export declare function summarize(samples: number[]): LatencySummary;

export declare function inpBand(
  p75: number,
): "good" | "needs-improvement" | "poor";

export declare function checkLimits(samples: number[]): {
  overAttention: number;
};
