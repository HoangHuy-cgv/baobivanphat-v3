export type GateCheckRun = {
  name: string;
  conclusion: string | null;
  started_at: string;
};

export declare const REQUIRED_GATE_CHECKS: string[];

export declare function namedCheckFailures(runs: GateCheckRun[]): string[];

export declare function browserShardFailures(runs: GateCheckRun[]): string[];
