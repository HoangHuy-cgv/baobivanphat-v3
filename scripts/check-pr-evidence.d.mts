export interface RunInspection {
  conclusion?: string | null;
  headSha?: string | null;
}

export type RunInspector = (query: {
  repo: string;
  runId: string;
}) => RunInspection;

export declare function liveRunInspector(query: {
  repo: string;
  runId: string;
}): RunInspection;

export type FileState = "ok" | "missing" | "empty";

export type FileChecker = (cited: string) => FileState;

export declare function checkEvidence(
  body: string,
  options?: {
    ui?: boolean;
    expectedRepo?: string;
    headSha?: string | null;
    runInspector?: RunInspector;
    fileChecker?: FileChecker;
    root?: string;
    changedFiles?: string[] | null;
  },
): string[];

export declare function checkDocTouch(
  changedFiles: string[] | null | undefined,
  lines: string[] | string,
): string[];
