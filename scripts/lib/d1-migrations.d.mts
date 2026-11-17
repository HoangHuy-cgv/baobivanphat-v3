export interface Precondition {
  file: string;
  sql: string;
  requirement: string;
  missingTableIsZero: boolean;
}

export type PreconditionResult = { file: string; count: number } | { file: string; error: string };

export declare const PRECONDITIONS: Precondition[];

export declare function parseDatabaseId(stdout: string, name: string): string;

export declare function parseCount(stdout: string): number;

export declare function parseNames(stdout: string): string[];

export declare function parseMigrationNames(stdout: string): string[];

export declare function preconditionFor(file: string): Precondition | undefined;

export declare function preflight(input: {
  files: string[];
  bookkeepingExists: boolean;
  applied: string[];
  appTableCount: number;
  cliPending: string[] | null;
  preconditionResults: PreconditionResult[];
}): { pending: string[]; failures: string[] };
