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

export declare function requiredJobsFromDisk(root: string): string[];

export declare function decide(input: {
  required: string[];
  runs: CheckRun[];
  headSha: string;
  currentHeadSha: string;
}): Verdict;

export interface Review {
  id: number | string;
  state: string;
  commit_id?: string;
  user?: { login?: string } | null;
}

export declare const NO_HUMAN_FILES: string[];

export declare const GATE_PATHS: RegExp[];

export declare const REVIEW_APPROVAL: string;

export declare function decideReviewApproval(input: {
  reviews: Review[];
  reviewLogin: string;
  authorLogin: string;
  headSha: string;
}): Verdict;

export declare function resolveReviewLogin(input: {
  configured: string | undefined;
}): { login: string | null; error: string | null };

export declare function repoSlug(): string | null;

export declare function short(sha: string | undefined): string;

export declare function call(
  token: string,
  method: string,
  route: string,
  body?: unknown,
): Promise<{ status: number; data: unknown }>;

export declare function needsHuman(files: string[]): boolean;
