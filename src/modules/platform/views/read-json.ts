import { type Decoder } from "../model/decode.ts";

export type ApiRequestInit = Omit<RequestInit, "body"> & {
  body?: BodyInit | null;
  json?: unknown;
};

export function apiFetch(input: string, init: ApiRequestInit = {}): Promise<Response> {
  const { json, headers, body, ...rest } = init;
  const resolvedHeaders =
    json !== undefined
      ? { "content-type": "application/json", ...headers }
      : headers;
  return fetch(input, {
    credentials: "include",
    ...rest,
    ...(resolvedHeaders === undefined ? {} : { headers: resolvedHeaders }),
    ...(json !== undefined ? { body: JSON.stringify(json) } : body === undefined ? {} : { body }),
  });
}

export class ResponseError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`the request failed with status ${String(status)}`);
    this.name = "ResponseError";
    this.status = status;
  }
}

export async function readJson<T>(response: Response, decode: Decoder<T>): Promise<T> {
  if (!response.ok) throw new ResponseError(response.status);
  const payload: unknown = await response.json();
  return decode(payload);
}

/** Parses JSON from any response (including 4xx error bodies) via `decode`, returning null on non-JSON bodies. */
export async function tryReadJson<T>(response: Response, decode: Decoder<T>): Promise<T | null> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }
  return decode(payload);
}
