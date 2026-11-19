const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

const VN_DATE_PARTS = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const NUMBER_FORMAT = new Intl.NumberFormat("vi-VN");

export function formatSmartDate(isoString: string | null | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString).slice(0, 10);

  const parts = VN_DATE_PARTS.formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";

  const currentYearParts = VN_DATE_PARTS.formatToParts(new Date());
  const currentYear = currentYearParts.find((p) => p.type === "year")?.value ?? "";

  if (year === currentYear) {
    return `${day}/${month}`;
  }
  return `${day}/${month}/${year}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "0";
  return NUMBER_FORMAT.format(value);
}

export function formatMoney(amount: number | null | undefined): string {
  return `${formatNumber(amount)} đ`;
}

export function parseFormattedNumber(input: string): number {
  const cleaned = input.replace(/\./g, "").replace(/,/g, ".").trim();
  const num = Number(cleaned);
  return Number.isNaN(num) ? 0 : num;
}
