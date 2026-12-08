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

export type CiTier = "docs" | "light" | "module" | "full";

export interface TierResult {
  tier: CiTier;
  module: string | null;
  unit: string[];
  specs: string[];
}

export declare const TIERS: CiTier[];
export declare const LINT_RULE_GUARD_TEST: string;
export declare function isHighRiskFile(file: string): boolean;
export declare function isLightFile(file: string): boolean;
export declare function isSharedInterfaceFile(file: string): boolean;
export declare function isPrintOnlyChange(changedFiles: string[]): boolean;
export declare function moduleE2eSpecs(
  module: string,
  changedFiles: string[],
): string[];
export declare function cleanPaths(changedFiles: string[]): string[];
export declare function classifyTier(changedFiles: string[]): TierResult;
