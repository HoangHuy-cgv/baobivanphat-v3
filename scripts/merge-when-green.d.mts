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

export interface IssueComment {
  id: number | string;
  body?: string;
  user?: { login?: string; type?: string } | null;
}

export declare function requiredJobs(workflow: string): string[];

export declare function requiredJobsFromDisk(root: string): string[];

export declare function decide(input: {
  required: string[];
  runs: CheckRun[];
  headSha: string;
  currentHeadSha: string;
}): Verdict;

export declare function decideVerdict(input: {
  comments: IssueComment[];
  owner: string;
  headSha: string;
}): Verdict;

export interface CommitStatus {
  id: number | string;
  state: string;
  context: string;
  url?: string;
  creator?: { login?: string } | null;
}

export declare const JUDGE_EXEMPT_FILES: string[];

export declare const JUDGE_NEVER_EXEMPT: RegExp[];

export declare const JUDGE_CONTEXT: string;

export declare const FORGEABLE_WARNING: string[];

export declare function decideJudgeStatus(input: {
  statuses: CommitStatus[];
  judgeLogin: string;
  authorLogin: string;
  headSha: string;
}): Verdict;

export declare function resolveJudgeLogin(input: {
  configured: string | undefined;
  env: string | undefined;
}): { login: string | null; error: string | null };

export declare function repoSlug(): string | null;

export declare function short(sha: string | undefined): string;

export declare function call(
  token: string,
  method: string,
  route: string,
  body?: unknown,
): Promise<{ status: number; data: unknown }>;

export declare function needsJudge(files: string[]): boolean;
