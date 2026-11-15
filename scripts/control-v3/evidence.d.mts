export declare const DEFAULT_OUT: string;

export declare function evidenceStem(options: {
  command: string;
  slug?: string | null;
  phone?: string | null;
  viewport?: string | null;
  at?: Date;
}): string;

export declare function evidencePaths(
  dir: string,
  stem: string,
): { png: string; json: string; stderr: string; exit: string };

export declare function captureStderr(): { restore: () => void; text: () => string };

export declare function record(options: {
  dir: string;
  stem: string;
  dryRun: boolean;
  plan: Record<string, unknown>;
  summary: Record<string, unknown>;
  run: (context: {
    files: { png: string; json: string; stderr: string; exit: string };
    summary: Record<string, unknown>;
  }) => Promise<{
    report?: Record<string, unknown>;
    code: number;
    reason?: string;
    keepsJson?: boolean;
  }>;
}): Promise<number>;
