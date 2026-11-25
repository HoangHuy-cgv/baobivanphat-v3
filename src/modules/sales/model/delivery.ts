import { canDeliver, type PaymentMode } from "./order.ts";

export const DELIVERY_STATES = ["delivery_draft", "delivery_done", "cancel"] as const;

export type DeliveryState = (typeof DELIVERY_STATES)[number];

export const DELIVERY_SOURCES = ["production", "stock", "purchase"] as const;

export type DeliverySource = (typeof DELIVERY_SOURCES)[number];

export type DeliveryAction = "post" | "cancel";

export function parseDeliveryState(value: unknown): DeliveryState {
  for (const state of DELIVERY_STATES) {
    if (value === state) return state;
  }
  throw new Error(`${String(value)} is not a delivery state`);
}

export function deliveryPaymentRefusal(input: {
  paymentMode: PaymentMode;
  paidMicros: number;
  amountToCollectMicros: number;
}): "delivery_unpaid" | null {
  const result = canDeliver({
    paymentMode: input.paymentMode,
    paidMicros: input.paidMicros,
    totalMicros: input.amountToCollectMicros,
  });
  return result.ok ? null : result.code;
}

export function deliveryWaitingForAccessories(input: {
  paymentMode: PaymentMode;
  accessoryDone: boolean;
}): boolean {
  return input.paymentMode !== "credit" && !input.accessoryDone;
}

export type DeliveryLineQuantity = {
  source: DeliverySource;
  orderedMicros: number;
  producedMicros: number;
  deliveredMicros: number;
  quantityMicros: number;
};

export function deliverableMicros(line: DeliveryLineQuantity): number {
  if (line.source === "production") {
    return Math.max(0, line.producedMicros - line.deliveredMicros);
  }
  return line.deliveredMicros > 0 ? 0 : line.orderedMicros;
}

export function deliveryQuantityRefusal(
  line: DeliveryLineQuantity,
): "invalid_quantity" | null {
  if (line.quantityMicros <= 0) return "invalid_quantity";
  const available = deliverableMicros(line);
  if (line.source === "production") {
    return line.quantityMicros <= available ? null : "invalid_quantity";
  }
  return line.quantityMicros === available ? null : "invalid_quantity";
}

export function silkDeliveryRefusal(outstandingMicros: number): "silk_job_pending" | null {
  return outstandingMicros > 0 ? "silk_job_pending" : null;
}

export function deliveryStateRefusal(input: {
  action: DeliveryAction;
  state: DeliveryState;
  photoKey: string | null;
}): "invalid_voucher_state" | "photo_required" | null {
  if (input.state !== "delivery_draft") return "invalid_voucher_state";
  if (input.action === "cancel") return null;
  return (input.photoKey ?? "").trim() === "" ? "photo_required" : null;
}
