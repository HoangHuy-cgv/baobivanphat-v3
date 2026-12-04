export declare const DEFAULT_PHONE: string;

export declare const VIEWPORT_PRESETS: Record<
  string,
  { name: string; width: number; height: number }
>;

export declare class ControlError extends Error {}

export declare function resolveTarget(target?: string): { slug: string; entryPath: string };

export declare function parseArgs(
  rest: string[],
  command: string,
): {
  flags: Set<string>;
  options: {
    phone: string;
    click: string | null;
    before: boolean;
    expectScreen: string | null;
    expectHeading: string | null;
    expectText: string[];
    expectNoText: string[];
    interactions: string | null;
    repetitions: number | null;
    simulateMismatch: string | null;
    out: string | null;
    viewport: { name: string; width: number; height: number };
    viewportGiven: boolean;
  };
  positionals: string[];
};

export declare function printHelp(stream?: { write: (chunk: string) => unknown }): void;
