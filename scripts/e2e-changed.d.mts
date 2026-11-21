export declare const CORE_PREFIXES: readonly string[];
export declare const SMOKE_PREFIXES: readonly string[];

export declare function resolveE2EScope(
  changedFiles: readonly string[],
  rootDir?: string,
): {
  specs: string[];
  full: boolean;
  smokeOnly: boolean;
  skip: boolean;
  core: string[];
  modules: string[];
};
