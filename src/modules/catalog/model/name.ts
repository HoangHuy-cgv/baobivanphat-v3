export function displayName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function nameKey(value: string): string {
  return displayName(value).toLowerCase();
}

export function legalName(value: string): string {
  return displayName(value).toUpperCase();
}

export function isNameKeyConflict(error: unknown): boolean {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current !== null && current !== undefined; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = (current as { cause?: unknown }).cause;
    } else {
      parts.push(String(current));
      break;
    }
  }
  const text = parts.join(" | ");
  return /UNIQUE constraint failed:\s*\w+\.name_key/i.test(text) || /name_key_unique/i.test(text);
}
