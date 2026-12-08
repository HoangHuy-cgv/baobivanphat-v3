export declare const DEFAULT_BASE_URL: string;
export declare let baseUrl: string;

export declare function setBaseUrl(next: string): string;

export declare function reach(
  targetUrl?: string,
): Promise<{ reachable: boolean; status: number | null }>;

export declare function checkSeeded(
  targetUrl?: string,
  phone?: string,
): Promise<boolean>;

export declare function browserStatus(): Promise<{
  name: string;
  available: boolean;
  executable: string | null;
}>;

export declare function unreachableMessage(targetUrl?: string): string;
export declare function browserMessage(): string;

export declare function assertExpectations(
  landed: {
    url: string;
    screen: string;
    screenSource: string;
    heading: string;
    auth: string;
  },
  options: {
    allowEmpty?: boolean;
    click?: string | null;
    actions?: readonly unknown[];
    expectScreen?: string | null;
    expectHeading?: string | null;
    expectText?: string[];
    expectNoText?: string[];
  },
  bodyText: string,
): void;

export declare function setBrowserSignalHandlerEnabled(enabled: boolean): void;
export declare function closeAllManagedBrowsers(): Promise<void>;
