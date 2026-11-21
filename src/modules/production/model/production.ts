export const MICROS = 1_000_000;

export type StockUnit = "meter" | "kg" | "piece" | "roll";

export const WORK_ORDER_ORIGINS = ["sales", "stock"] as const;
export type WorkOrderOrigin = (typeof WORK_ORDER_ORIGINS)[number];

export const WORK_ORDER_STATES = ["draft", "ready", "in_progress", "done", "cancel"] as const;
export type WorkOrderState = (typeof WORK_ORDER_STATES)[number];

export const WORK_STEPS = ["laminate", "cut", "fit_spout", "fit_handle", "fit_tag"] as const;
export type WorkStep = (typeof WORK_STEPS)[number];

export const ACCESSORY_STEPS: readonly WorkStep[] = ["fit_spout", "fit_handle", "fit_tag"];

export function isAccessoryStep(step: string): boolean {
  return (ACCESSORY_STEPS as readonly string[]).includes(step);
}

export const SCRAP_KINDS = ["blown_plastic", "laminated_film", "mono_film"] as const;
export type ScrapKind = (typeof SCRAP_KINDS)[number];

const CONVERTING_STEPS: readonly WorkStep[] = ["laminate", "cut"];
const PRODUCT_UNITS: Record<string, StockUnit> = {
  laminated_pouch: "piece",
  laminated_roll: "meter",
  single_film_pouch: "kg",
  tui_ngcs: "piece",
};

const NOT_FOUND = new Set(["work_order_not_found", "order_not_found", "line_not_found", "product_not_found"]);

export type ProductionErrorCode =
  | "work_order_not_found"
  | "order_not_found"
  | "line_not_found"
  | "product_not_found"
  | "invalid_origin"
  | "invalid_quantity"
  | "invalid_work_order_state"
  | "invalid_material"
  | "invalid_step"
  | "missing_route"
  | "product_not_saleable"
  | "insufficient_raw_material"
  | "negative_stock"
  | "missing_reason"
  | "work_order_has_output"
  | "missing_scrap_weigh"
  | "no_work_steps"
  | "scrap_item_missing"
  | "gate2_receivable_unpaid";

export class ProductionError extends Error {
  readonly code: ProductionErrorCode;

  constructor(code: ProductionErrorCode, message: string) {
    super(message);
    this.name = "ProductionError";
    this.code = code;
  }

  get status(): 400 | 404 {
    return NOT_FOUND.has(this.code) ? 404 : 400;
  }
}

export function productUnit(group: string): StockUnit {
  return PRODUCT_UNITS[group] ?? "piece";
}

export function isWholeUnit(unit: StockUnit): boolean {
  return unit === "piece" || unit === "roll";
}

export function parseQuantityMicros(value: unknown, unit: StockUnit, allowZero = false): number {
  const number = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof number !== "number" || !Number.isFinite(number) || number < 0) {
    throw new ProductionError("invalid_quantity", "a quantity is a finite number");
  }
  const micros = Math.round(number * MICROS);
  if (!allowZero && micros === 0) {
    throw new ProductionError("invalid_quantity", "a quantity is above zero");
  }
  if (isWholeUnit(unit) && micros % MICROS !== 0) {
    throw new ProductionError("invalid_quantity", `a ${unit} quantity is a whole number`);
  }
  return micros;
}

export type StepPlanInput = {
  origin: WorkOrderOrigin;
  productGroup: string;
  route: string | null;
  closure: string | null;
  handleType: string;
  hasTag: boolean;
};

export function stepPlan(input: StepPlanInput): WorkStep[] {
  if (input.origin === "sales" && input.route === null && input.productGroup === "laminated_pouch") {
    throw new ProductionError("missing_route", "a laminated pouch order needs its route before production");
  }
  if (input.productGroup === "single_film_pouch") {
    throw new ProductionError("no_work_steps", "a single film pouch runs through silk printing, not a work order");
  }
  const plan: WorkStep[] = [];
  if (input.productGroup === "laminated_roll") {
    plan.push("laminate");
  } else if (input.origin === "stock") {
    plan.push("cut");
  } else if (input.productGroup === "laminated_pouch" && input.route === "in_house") {
    plan.push("cut");
  }
  if (input.closure === "spout") plan.push("fit_spout");
  if (input.handleType === "fit_handle") plan.push("fit_handle");
  if (input.hasTag) plan.push("fit_tag");
  if (plan.length === 0) {
    throw new ProductionError("no_work_steps", "this product has no workshop step to run");
  }
  return plan;
}

export function terminalStep(plan: readonly WorkStep[]): WorkStep | null {
  for (const step of plan) {
    if (CONVERTING_STEPS.includes(step)) return step;
  }
  return null;
}

export function theoreticalBagsMicros(filmMeterMicros: number, cutPitchMm: number): number {
  if (filmMeterMicros <= 0 || cutPitchMm <= 0) return 0;
  return Math.floor((filmMeterMicros * 1000) / (MICROS * cutPitchMm)) * MICROS;
}

export function wasteWarning(theoreticalMicros: number, goodMicros: number): boolean {
  if (theoreticalMicros <= 0) return false;
  const waste = theoreticalMicros - goodMicros;
  return waste * 100 > theoreticalMicros * 2;
}

export function requiredMicros(bomQuantityMicros: number, producedMicros: number): number {
  if (producedMicros <= 0) return 0;
  return Math.round((bomQuantityMicros * producedMicros) / MICROS);
}

export function proratedRequirement(planMicros: number, producedMicros: number, orderedMicros: number): number {
  if (producedMicros <= 0 || orderedMicros <= 0) return 0;
  return Math.round((planMicros * producedMicros) / orderedMicros);
}

export function unusedMicros(issuedMicros: number, required: number): number {
  return Math.max(0, issuedMicros - required);
}

export function allStepsDone(steps: readonly { state: string }[]): boolean {
  return steps.length > 0 && steps.every((step) => step.state === "done");
}

export function anyStepReported(steps: readonly { state: string }[]): boolean {
  return steps.some((step) => step.state === "done");
}

export type LineOrderFacts = { state: WorkOrderState; producedMicros: number };

export type LineCounts = { producedMicros: number; openWorkOrders: number };

export type LineCountChange =
  | { kind: "open" }
  | { kind: "close" }
  | { kind: "output"; deltaMicros: number };

export function lineCounts(orders: readonly LineOrderFacts[]): LineCounts {
  let producedMicros = 0;
  let openWorkOrders = 0;
  for (const order of orders) {
    if (order.state === "cancel") continue;
    producedMicros += order.producedMicros;
    if (order.state === "draft" || order.state === "ready" || order.state === "in_progress") {
      openWorkOrders += 1;
    }
  }
  return { producedMicros, openWorkOrders };
}

export function applyLineChange(counts: LineCounts, change: LineCountChange): LineCounts {
  if (change.kind === "open") {
    return { producedMicros: counts.producedMicros, openWorkOrders: counts.openWorkOrders + 1 };
  }
  if (change.kind === "close") {
    return {
      producedMicros: counts.producedMicros,
      openWorkOrders: Math.max(0, counts.openWorkOrders - 1),
    };
  }
  return {
    producedMicros: Math.max(0, counts.producedMicros + change.deltaMicros),
    openWorkOrders: counts.openWorkOrders,
  };
}
