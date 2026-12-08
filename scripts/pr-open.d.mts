export interface PrBodyOptions {
  type: string;
  doneCheck: string;
  evidence: string;
  beforeAfter?: string;
  repro?: string;
  after?: string;
  metric?: string;
  pin?: string;
  noDoc?: string;
  ui: boolean;
}

export declare function detectUiChange(changedFiles: string[]): boolean;
export declare function buildPrBody(opts: PrBodyOptions): string;
