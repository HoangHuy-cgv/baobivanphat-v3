export declare function deliveryKeyFor(eventName: string, event: unknown): string | null;

export declare function shouldSend(
  eventName: string,
  event: unknown,
  options?: {
    pullRequestState?: string;
    log?: (line: string) => void;
  },
): boolean;

export declare function deliveryIdFor(eventName: string, event: unknown): string;

export declare function deliver(options: {
  url: string;
  secret: string;
  eventName: string;
  event: unknown;
  attempts?: number;
  baseMs?: number;
  capMs?: number;
  sleep?: (ms: number) => Promise<void>;
  fetchImpl?: (
    url: string,
    init: { method: string; headers: Record<string, string>; body: string },
  ) => Promise<{ status: number; text: () => Promise<string> }>;
  now?: () => number;
  log?: (line: string) => void;
  error?: (line: string) => void;
}): Promise<{
  ok: boolean;
  attempts: number;
  status: number | null;
  deliveryId: string;
}>;

export declare function targetFor(eventName: string): {
  url: string | undefined;
  secret: string | undefined;
};
