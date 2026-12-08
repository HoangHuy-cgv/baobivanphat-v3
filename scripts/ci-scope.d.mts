export interface BrowserMatrix {
  shardIndex: number[];
  shardTotal: number[];
}

export interface BrowserScopeResult {
  mode: "full" | "targeted";
  matrix: BrowserMatrix;
  specs: string[];
}

export declare const MODULE_E2E_SPECS: Record<string, string[]>;
export declare const FULL_MATRIX: BrowserMatrix;
export declare const TARGETED_MATRIX: BrowserMatrix;
export declare function classifyBrowserScope(
  changedFiles: string[],
): BrowserScopeResult;
