export const VAT_RATE = 8;

export const ORDER_STATES = ["draft", "sale", "cancel"] as const;
export type OrderState = (typeof ORDER_STATES)[number];

export const ORDER_TYPES = ["new_print", "reprint", "reprint_edit"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const PRODUCT_GROUPS = [
  "laminated_pouch",
  "laminated_roll",
  "single_film_pouch",
  "tui_ngcs",
] as const;
export type ProductGroup = (typeof PRODUCT_GROUPS)[number];

export const PRINT_TYPES = ["no_print", "silk_screen", "rotogravure", "offset"] as const;
export type PrintType = (typeof PRINT_TYPES)[number];

export const ROUTES = ["in_house", "combine", "trading"] as const;
export type Route = (typeof ROUTES)[number];

export const STOCK_BULK_GROUPS: readonly ProductGroup[] = ["tui_ngcs", "single_film_pouch"];

export type SalesErrorCode =
  | "invalid_customer"
  | "invalid_quantity"
  | "invalid_unit_price"
  | "invalid_route"
  | "product_not_found"
  | "product_not_saleable"
  | "line_missing_price"
  | "missing_brand"
  | "mixed_route"
  | "missing_route"
  | "missing_design_file"
  | "reprint_lock_unresolved"
  | "missing_reason"
  | "live_children"
  | "line_locked_by_child"
  | "invalid_order_type"
  | "invalid_tool_charge"
  | "empty_order"
  | "order_not_found"
  | "line_not_found"
  | "invalid_order_state";

export class SalesError extends Error {
  readonly code: SalesErrorCode;

  constructor(code: SalesErrorCode, message: string) {
    super(message);
    this.name = "SalesError";
    this.code = code;
  }
}

export type PricedLine = { quantity: number; unitPrice: number | null };

export type ToolCharge = { cylinderQuantity: number; cylinderUnitPrice: number; plateFee: number };

export type RoutedLine = {
  productGroup: ProductGroup;
  printType: PrintType;
  route: Route | null;
};

export function lineGoods(quantity: number, unitPrice: number): number {
  return quantity * unitPrice;
}

export function toolTotal(tool: ToolCharge): number {
  return tool.cylinderQuantity * tool.cylinderUnitPrice + tool.plateFee;
}

// money.md §1.3
export function withVat(exVat: number): number {
  return Math.round(exVat * (1 + VAT_RATE / 100));
}

// money.md §1.3
export function orderTotal(goods: number, tool: number): number {
  return withVat(goods + tool);
}

// money.md §1.4
export function settlementTotal(lines: { quantity: number; unitPrice: number }[], tool: number): number {
  const goods = lines.reduce((sum, line) => sum + lineGoods(line.quantity, line.unitPrice), 0);
  return orderTotal(goods, tool);
}

// money.md §1.3
export function requiredDeposit(
  printType: PrintType | null,
  goods: number,
  tool: number,
): number | null {
  if (printType === null) return null;
  const goodsVat = withVat(goods);
  const toolVat = withVat(tool);
  if (printType === "rotogravure") return Math.round(goodsVat / 2) + toolVat;
  if (printType === "offset") return Math.round((goodsVat + toolVat) / 2);
  return Math.round(goodsVat / 2);
}

export function orderPrintType(lines: RoutedLine[]): PrintType | null {
  const kinds = [...new Set(lines.map((line) => line.printType))];
  return kinds.length === 1 ? (kinds[0] as PrintType) : null;
}

// supply.md §4
export function resolveRoute(line: RoutedLine): string {
  return line.productGroup === "laminated_pouch" ? (line.route ?? "") : line.productGroup;
}

export function isSingleRoute(lines: RoutedLine[]): boolean {
  const resolved = lines.map(resolveRoute);
  return resolved.every((route) => route !== "" && route === resolved[0]);
}

export function needsBrand(lines: RoutedLine[]): boolean {
  return lines.some((line) => (STOCK_BULK_GROUPS as readonly string[]).includes(line.productGroup));
}

export function isPrinted(lines: RoutedLine[]): boolean {
  return lines.some((line) => line.printType !== "no_print");
}

export type ChildQuantities = { received: number[]; produced: number[]; delivered: number[] };

export type LineLedger = {
  ordered: number;
  received: number;
  produced: number;
  delivered: number;
  remaining: number;
};

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

// flow.md §2
export function lineLedger(ordered: number, children: ChildQuantities): LineLedger {
  const received = sum(children.received);
  const produced = sum(children.produced);
  const delivered = sum(children.delivered);
  const target = produced > 0 ? produced : ordered;
  return { ordered, received, produced, delivered, remaining: Math.max(0, target - delivered) };
}

// glossary.md §2.1
export function isLineFull(ledger: LineLedger): boolean {
  const target = ledger.produced > 0 ? ledger.produced : ledger.ordered;
  return ledger.delivered >= target;
}

// glossary.md §2.1
export function isCompleted(allFull: boolean, receivable: number): boolean {
  return allFull && receivable <= 0;
}

export type SaleProduct = {
  hasBom: boolean;
  active: boolean;
  hasTag: boolean;
};

export type ConfirmContext = {
  brand: string | null;
  designFileKey: string | null;
  orderType: OrderType | null;
  lockFileKey: string | null;
  products: Map<string, SaleProduct>;
};

export function requiresBom(line: RoutedLine, product: Pick<SaleProduct, "hasTag">): boolean {
  if (line.productGroup === "single_film_pouch") return false;
  if (line.productGroup === "laminated_roll" || line.productGroup === "tui_ngcs") return true;
  if (line.route === "in_house" || line.route === "combine") return true;
  return line.route === "trading" && product.hasTag;
}

// flow.md §1
export function confirmGate(
  lines: (RoutedLine & PricedLine & { productId: string })[],
  context: ConfirmContext,
): SalesErrorCode | null {
  if (lines.some((line) => line.unitPrice === null || line.unitPrice <= 0)) return "line_missing_price";
  for (const line of lines) {
    const product = context.products.get(line.productId);
    if (product === undefined || !product.active) return "product_not_saleable";
    if (requiresBom(line, product) && !product.hasBom) return "product_not_saleable";
  }
  if (needsBrand(lines) && (context.brand ?? "").trim() === "") return "missing_brand";
  if (
    lines.some((line) => line.productGroup === "laminated_pouch" && line.route === null)
  ) {
    return "missing_route";
  }
  if (!isSingleRoute(lines)) return "mixed_route";
  if (isPrinted(lines) && (context.designFileKey ?? "").trim() === "") return "missing_design_file";
  if (context.orderType === "reprint" && (context.lockFileKey ?? "").trim() === "") {
    return "reprint_lock_unresolved";
  }
  return null;
}

export function parseQuantity(value: unknown): number {
  const quantity = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new SalesError("invalid_quantity", "a line quantity is a whole number above zero");
  }
  return quantity;
}

export function parseUnitPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const price = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(price) || price <= 0) {
    throw new SalesError("invalid_unit_price", "a unit price is empty or a whole number above zero");
  }
  return price;
}

export const PAYMENT_MODES = ["prepaid", "postpaid"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export function parsePaymentMode(value: unknown): PaymentMode {
  const found = PAYMENT_MODES.find((mode) => mode === value);
  if (found === undefined) throw new Error(`${String(value)} is not a payment mode`);
  return found;
}

export function parseRoute(value: unknown): Route | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !(ROUTES as readonly string[]).includes(value)) {
    throw new SalesError("invalid_route", "a route is in_house, combine, or trading");
  }
  return value as Route;
}

export function parseOrderType(value: unknown): OrderType | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !(ORDER_TYPES as readonly string[]).includes(value)) {
    throw new SalesError("invalid_order_type", "an order type is new_print, reprint, or reprint_edit");
  }
  return value as OrderType;
}

export function parseOrderState(value: unknown): OrderState {
  for (const state of ORDER_STATES) {
    if (value === state) return state;
  }
  throw new SalesError("invalid_order_state", `${String(value)} is not a draft, sale, or cancel state`);
}

export function parseProductGroup(value: unknown): ProductGroup {
  for (const group of PRODUCT_GROUPS) {
    if (value === group) return group;
  }
  throw new SalesError("product_not_found", `${String(value)} is no known product group`);
}

export function parsePrintType(value: unknown): PrintType {
  for (const printType of PRINT_TYPES) {
    if (value === printType) return printType;
  }
  throw new SalesError("product_not_found", `${String(value)} is no known print type`);
}

export const LIVE_CHILD_KINDS = [
  "delivery",
  "print_job_line",
  "work_order",
  "purchase_order",
  "receipt",
] as const;

export type LiveChildKind = (typeof LIVE_CHILD_KINDS)[number];

export type LiveChild = { kind: LiveChildKind; id: string | null; code: string | null; at: number };

// flow.md §8
export function newestFirst(children: LiveChild[]): LiveChild[] {
  return [...children].sort((left, right) => right.at - left.at);
}

export type OrderLineView = {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  productGroup: ProductGroup;
  printType: PrintType;
  route: Route | null;
  quantity: number;
  unitPrice: number | null;
  deliveryDate: string | null;
  bomVersion: number | null;
  ledger: { ordered: number; received: number; produced: number; delivered: number; remaining: number };
  lineFull: boolean;
};

export type OrderView = {
  id: string;
  code: string;
  customer: { id: string; code: string; name: string };
  salesperson: string | null;
  brand: string | null;
  paymentMode: "prepaid" | "postpaid";
  vatRate: number;
  orderType: OrderType | null;
  designFileKey: string | null;
  state: OrderState;
  createdAt: string;
  purchaseNoted: boolean;
  tool: { cylinderQuantity: number; cylinderUnitPrice: number; plateFee: number };
  lines: OrderLineView[];
  goods: number;
  toolAmount: number;
  orderTotal: number;
  settlementTotal: number;
  amountToCollect: number;
  orderPaid: number;
  orderReceivable: number;
  requiredDeposit: number | null;
  missingPrice: boolean;
  singleRoute: boolean;
  needsBrand: boolean;
  printed: boolean;
  full: boolean;
  completed: boolean;
};
