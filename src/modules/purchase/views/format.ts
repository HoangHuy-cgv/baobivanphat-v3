const NUMBER_FORMAT = new Intl.NumberFormat("vi-VN");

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
