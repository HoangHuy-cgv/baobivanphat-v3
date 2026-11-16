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
