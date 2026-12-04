export function dayKey(at: Date): string {
  return at.toISOString().slice(0, 10);
}
