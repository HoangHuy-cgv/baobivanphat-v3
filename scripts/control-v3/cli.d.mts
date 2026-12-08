export declare const DEFAULT_PHONE: string;

export declare const VIEWPORT_PRESETS: Record<
  string,
  { name: string; width: number; height: number }
>;

export declare class ControlError extends Error {}

export declare function resolveTarget(target?: string): {
  slug: string;
  entryPath: string;
};

export declare type ControlAction =
  | { type: "click"; testid: string }
  | { type: "click-role"; role: string; name: string }
  | { type: "fill"; testid: string; value: string }
  | { type: "fill-label"; label: string; value: string }
  | { type: "select"; testid: string; value: string }
  | { type: "select"; testid: string; option: string }
  | { type: "press"; key: string };

export declare function parseArgs(
  rest: string[],
  command: string,
): {
  flags: Set<string>;
  options: {
    phone: string;
    click: string | null;
    actions: ControlAction[];
    before: boolean;
    expectScreen: string | null;
    expectHeading: string | null;
    expectText: string[];
    expectNoText: string[];
    interactions: string | null;
    repetitions: number | null;
    simulateMismatch: string | null;
    out: string | null;
    baseUrl: string | null;
    isolated: boolean;
    fresh: boolean;
    allowEmpty: boolean;
    viewport: { name: string; width: number; height: number };
    viewportGiven: boolean;
  };
  positionals: string[];
};

export declare function printHelp(stream?: {
  write: (chunk: string) => unknown;
}): void;
