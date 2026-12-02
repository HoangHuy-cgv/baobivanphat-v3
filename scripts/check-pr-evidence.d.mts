export interface RunInspection {
  conclusion?: string | null;
  headSha?: string | null;
}

export type RunInspector = (query: { repo: string; runId: string }) => RunInspection;

export declare function liveRunInspector(query: { repo: string; runId: string }): RunInspection;

export declare function checkEvidence(
  body: string,
  options?: {
    ui?: boolean;
    expectedRepo?: string;
    headSha?: string | null;
    runInspector?: RunInspector;
  },
): string[];
