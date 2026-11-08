import { type Decoder } from "../model/decode.ts";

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
