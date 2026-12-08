export interface WcagCriterion {
  id: string;
  title: string;
  level: string;
  covers: string;
}

export declare const WCAG_NAVIGATION: WcagCriterion[];

export declare const WCAG_SOURCE: string;

export declare const LABEL_WORDING_NOTE: string;

export declare const VIEW_TITLES: Record<
  string,
  { declared: string; headings: string[] }
>;

export declare function normalizeLabel(value: unknown): string;

export interface LabelEntry {
  route: string;
  declared: string;
  url?: string;
  screen: string;
  screenSource: string;
  heading: string;
  pageErrors?: number;
  consoleErrors?: number;
}

export interface ComparedEntry extends LabelEntry {
  match: boolean;
  reason: string;
}

export declare function compareEntry(entry: LabelEntry): ComparedEntry;
