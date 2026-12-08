// Pure latency math for `control-v3 measure`.
//
// Thresholds are published bars, not invented targets:
// - INP good <= 200 ms, needs improvement 200-500 ms, poor > 500 ms, 75th
//   percentile (desktop and mobile share the bar):
//   https://web.dev/articles/inp and
//   https://web.dev/articles/defining-core-web-vitals-thresholds
//   (updated 2025-09-02).
// - Nothing past 1000 ms without a visible progress state, and nothing past
//   10 s (NN/g response-time limits):
//   https://www.nngroup.com/articles/response-times-3-important-limits
//
// Bands categorize; only the two NN/g limits fail a run. INP "poor" is
// reported, not a gate, because these are lab numbers from one PC, not
// field CrUX data.

export const INP_GOOD_MS = 200;
export const INP_NEEDS_IMPROVEMENT_MS = 500;
export const PROGRESS_LIMIT_MS = 1000;
export const ATTENTION_LIMIT_MS = 10000;

export const MIN_REPETITIONS = 20;

export const THRESHOLD_SOURCES = [
  "https://web.dev/articles/inp",
  "https://web.dev/articles/defining-core-web-vitals-thresholds",
  "https://www.nngroup.com/articles/response-times-3-important-limits",
];

function sortedCopy(samples) {
  return [...samples].sort((left, right) => left - right);
}

// Nearest-rank percentile over a sorted-or-not sample list.
export function percentile(samples, rank) {
  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error("percentile needs at least one sample");
  }
  if (!(rank > 0 && rank <= 100))
    throw new Error(`percentile rank ${rank} is outside 1-100`);
  const ordered = sortedCopy(samples);
  const at = Math.min(ordered.length, Math.ceil((rank / 100) * ordered.length));
  return ordered[at - 1];
}

export function summarize(samples) {
  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error("summarize needs at least one sample");
  }
  const ordered = sortedCopy(samples);
  return {
    n: ordered.length,
    min: ordered[0],
    p50: percentile(ordered, 50),
    p75: percentile(ordered, 75),
    max: ordered[ordered.length - 1],
  };
}

export function inpBand(p75) {
  if (p75 <= INP_GOOD_MS) return "good";
  if (p75 <= INP_NEEDS_IMPROVEMENT_MS) return "needs-improvement";
  return "poor";
}

// Hard limits only. Returns the counts a run fails on.
export function checkLimits(samples) {
  const overAttention = samples.filter((value) => value > ATTENTION_LIMIT_MS);
  return { overAttention: overAttention.length };
}
