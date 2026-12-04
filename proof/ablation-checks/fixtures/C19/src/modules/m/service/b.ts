export function printedOn(at: Date): string {
  return at.toLocaleString("vi-VN", { year: "numeric", month: "2-digit", day: "2-digit" });
}
