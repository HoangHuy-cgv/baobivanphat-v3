export declare function migrationFiles(): Promise<string[]>;

export declare function pendingNames(files: string[], applied: string[]): string[];

export declare function declaredTables(source: string): { table: string; columns: string[] }[];

export declare function missingColumns(
  expected: { table: string; columns: string[] }[],
  actual: { table: string; column: string }[],
): string[];
