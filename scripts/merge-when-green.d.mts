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
  judges?: string[];
}): Verdict;

export declare const JUDGE_LOGINS: string[];

export declare const JUDGE_EXEMPT_PREFIXES: string[];

export declare const JUDGE_NEVER_EXEMPT_PREFIXES: string[];

export declare function needsJudge(files: string[]): boolean;
