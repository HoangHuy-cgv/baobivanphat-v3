import type { PrintJobView, PurchaseOrderView } from "./types.ts";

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

export function purchaseOrderTone(state: PurchaseOrderView["state"]): "warning" | "success" | "danger" | "muted" {
  switch (state) {
    case "ordered":
    case "partial_receipt":
      return "warning";
    case "received":
      return "success";
    case "cancel":
      return "danger";
    default:
      return "muted";
  }
}

export function printJobTone(state: PrintJobView["state"]): "warning" | "success" | "danger" | "muted" | "primary" {
  switch (state) {
    case "job_draft":
      return "muted";
    case "sent":
      return "primary";
    case "partial":
      return "warning";
    case "closed":
      return "success";
    case "cancel":
      return "danger";
    default:
      return "muted";
  }
}
