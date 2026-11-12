export class DecodeError extends Error {
  readonly at: string;
  readonly expected: string;

  constructor(at: string, expected: string) {
    super(`${at} must be ${expected}`);
    this.name = "DecodeError";
    this.at = at;
    this.expected = expected;
  }
}

export type Decoder<T> = (value: unknown) => T;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(at: string, expected: string): never {
  throw new DecodeError(at, expected);
}

export const text: Decoder<string> = (value) =>
  typeof value === "string" ? value : fail("payload", "text");

export function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

export const count: Decoder<number> = (value) =>
  typeof value === "number" && Number.isFinite(value) ? value : fail("payload", "a number");

export const flag: Decoder<boolean> = (value) =>
  typeof value === "boolean" ? value : fail("payload", "true or false");

export function oneOf<T extends string>(values: readonly T[]): Decoder<T> {
  return (value) =>
    typeof value === "string" && (values as readonly string[]).includes(value)
      ? (value as T)
      : fail("payload", values.join(" or "));
}

export function listOf<T>(item: Decoder<T>): Decoder<T[]> {
  return (value) => {
    if (!Array.isArray(value)) fail("payload", "a list");
    return value.map((entry, index) => {
      try {
        return item(entry);
      } catch (error) {
        if (error instanceof DecodeError) throw new DecodeError(`[${String(index)}].${error.at}`, error.expected);
        throw error;
      }
    });
  };
}

export function nullable<T>(item: Decoder<T>): Decoder<T | null> {
  return (value) => (value === null ? null : item(value));
}

export function maybe<T>(item: Decoder<T>): Decoder<T | undefined> {
  return (value) => (value === undefined ? undefined : item(value));
}

export function obj<T>(shape: { [K in keyof T]: Decoder<T[K]> }): Decoder<T> {
  const keys = Object.keys(shape) as (keyof T & string)[];
  return (value) => {
    if (!isRecord(value)) fail("payload", "an object");
    const decoded: Record<string, unknown> = {};
    for (const key of keys) {
      try {
        decoded[key] = shape[key](value[key]);
      } catch (error) {
        if (error instanceof DecodeError) throw new DecodeError(`${key}.${error.at}`, error.expected);
        throw error;
      }
    }
    // Each field was decoded against the declared type above, so the assembled
    // record is T. TypeScript cannot express "every key of T was visited".
    return decoded as T;
  };
}
