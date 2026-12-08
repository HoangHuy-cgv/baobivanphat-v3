export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isOneOf<T extends string | number>(
  list: readonly T[],
  value: unknown,
): value is T {
  if (typeof value !== "string" && typeof value !== "number") return false;
  return list.some((entry) => entry === value);
}

export function jsonRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object") return null;
  return { ...value };
}
