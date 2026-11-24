export interface CheckRun {
  id: number | string;
  name: string;
  status?: string;
  conclusion?: string | null;
}

export interface Verdict {
  allowed: boolean;
  lines: string[];
  reason: string | null;
}

export declare function requiredJobs(workflow: string): string[];

export declare const MAIN_FIX_LABEL: string;

export declare function mainFixLabeled(pr: { labels?: Array<string | { name?: string }> } | null): boolean;

export declare function requiredJobsFromDisk(root: string): string[];

export declare function requiredJobsFromTexts(texts: string[]): string[];

export declare function decide(input: {
  required: string[];
  runs: CheckRun[];
  headSha: string;
  currentHeadSha: string;
}): Verdict;

export declare function repoSlug(): string | null;

export declare function short(sha: string | undefined): string;

export declare function call(
  token: string,
  method: string,
  route: string,
  body?: unknown,
): Promise<{ status: number; data: unknown }>;
