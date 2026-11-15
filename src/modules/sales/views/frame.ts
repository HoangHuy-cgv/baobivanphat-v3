import {
  formatMicrosQuantity,
  lineGoodsFromMicros,
  microsToQuantity,
  orderTotal,
  parseQuantityMicros,
  toolTotal,
  type OrderType,
  type OrderState,
  type OrderView,
  type PrintType,
  type ProductGroup,
} from "../model/order.ts";
import { GROUP_UNIT, SALES_ERROR_LABEL } from "./labels.ts";
import { labelFor } from "../../../labels/index.ts";
import type { SalesActionData } from "./sales-action.ts";
import type { OptionProduct } from "./sales-decode.ts";

export type SalesTab = "open" | "done" | "cancel";

export type OrderFace =
  | "pending_deposit"
  | "draft"
  | "sale"
  | "delivered"
  | "done"
  | "cancel";

export type Placement = { tab: SalesTab; face: OrderFace };

export const FACE_LABEL: Record<OrderFace, string> = {
  pending_deposit: labelFor("sales_order_state", "draft"),
  draft: labelFor("cash_voucher_state", "draft"),
  sale: labelFor("sales_order_state", "sale"),
  delivered: labelFor("sales_order_state", "full"),
  done: labelFor("sales_order_state", "completed"),
  cancel: labelFor("sales_order_state", "cancel"),
};

export const SALES_TABS: readonly { id: SalesTab; label: string; testId: string }[] = [
  { id: "open", label: "Đang xử lý", testId: "sales-tab-open" },
  { id: "done", label: labelFor("sales_order_state", "completed"), testId: "sales-tab-done" },
  { id: "cancel", label: labelFor("sales_order_state", "cancel"), testId: "sales-tab-cancel" },
];

export type ListLine = { name: string; quantityLabel: string };

export type OrderRowView = {
  id: string;
  code: string;
  tab: SalesTab;
  face: OrderFace;
  faceLabel: string;
  dateLabel: string;
  customerName: string;
  brandDisplay: string;
  quantityLabel: string;
  orderTotal: string;
  paidLabel: string;
  receivableLabel: string;
  lines: ListLine[];
  searchText: string;
};

export type FrameDrawer =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "view"; orderId: string }
  | { kind: "edit"; orderId: string };

export type FrameAlert = {
  key: string;
  text: string;
  children?: NonNullable<SalesActionData["children"]>;
};

export type ViewActions = {
  edit: boolean;
  confirm: boolean;
  cancelDraft: boolean;
  cancelConfirmed: boolean;
  design: boolean;
};

export type MoneyLine = {
  label: string;
  value: string;
  strong: boolean;
  underline?: boolean;
  testId?: string;
};

export type CreateLine = {
  key: string;
  productId: string;
  quantity: string;
  unitPrice: string;
  deliveryDate: string;
  designFileKey?: string;
};

export type CreateDraft = {
  customerId: string;
  brand: string;
  orderType: OrderType | "";
  designFileKey: string;
  note: string;
  cylinderQuantity: string;
  cylinderUnitPrice: string;
  plateFee: string;
  lines: CreateLine[];
};

export type CreatePostFields = {
  customerId: string;
  brand: string;
  orderType: string;
  designFileKey: string;
  note: string;
  cylinderQuantity: string;
  cylinderUnitPrice: string;
  plateFee: string;
  linesJson: string;
};

export type EditLine = CreateLine & {
  id?: string;
  locked: boolean;
  productName?: string;
};

export type EditDraft = {
  orderId: string;
  state: OrderState;
  customerId: string;
  lockCustomer: boolean;
  brand: string;
  orderType: OrderType | "";
  designFileKey: string;
  note: string;
  cylinderQuantity: string;
  cylinderUnitPrice: string;
  plateFee: string;
  reason: string;
  needsReason: boolean;
  orderPaid: number;
  lines: EditLine[];
};

export type EditPostFields = CreatePostFields & {
  orderId: string;
  reason: string;
};

const MONEY = new Intl.NumberFormat("vi-VN");
const VN_DAY_MONTH = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function formatMoney(amount: number): string {
  return `${MONEY.format(amount)} đ`;
}

export function formatAmount(amount: number): string {
  return formatMoney(amount);
}

function errorLabel(code: string): string {
  if (code in SALES_ERROR_LABEL) {
    return SALES_ERROR_LABEL[code as keyof typeof SALES_ERROR_LABEL];
  }
  return `Lỗi thao tác (${code}).`;
}

export function placeOrder(
  order: Pick<
    OrderView,
    "state" | "full" | "completed" | "paymentMode" | "requiredDeposit" | "orderPaid"
  >,
): Placement {
  if (order.state === "cancel") return { tab: "cancel", face: "cancel" };
  if (order.completed) return { tab: "done", face: "done" };
  if (order.state === "sale" && order.full) return { tab: "open", face: "delivered" };
  if (order.state === "sale") return { tab: "open", face: "sale" };
  if (order.paymentMode === "prepaid" && (order.requiredDeposit ?? 0) > order.orderPaid) {
    return { tab: "open", face: "pending_deposit" };
  }
  return { tab: "open", face: "draft" };
}

export function quantityLabel(quantity: number, group: ProductGroup): string {
  const formatted = quantity.toLocaleString("vi-VN", { maximumFractionDigits: 6 });
  return `${formatted} ${GROUP_UNIT[group]}`;
}

export function orderQuantityLabel(
  order: Pick<OrderView, "productGroup" | "lines">,
): string {
  if (order.lines.length === 0 || order.productGroup === null) return "—";
  const totalMicros = order.lines.reduce((sum, line) => sum + line.quantityMicros, 0);
  return quantityLabel(microsToQuantity(totalMicros), order.productGroup);
}

export function orderBrandDisplay(
  order: Pick<OrderView, "brand" | "needsBrand" | "lines">,
): string {
  const cleanBrand = (order.brand ?? "").trim();
  if (order.needsBrand || cleanBrand !== "") {
    return cleanBrand || "—";
  }
  const primary = order.lines[0]?.productName ?? "";
  if (primary === "") return "—";
  return order.lines.length > 1 ? `${primary} (+${order.lines.length - 1})` : primary;
}

export function listLines(lines: OrderView["lines"]): ListLine[] {
  return lines.map((line) => ({
    name: line.productName,
    quantityLabel: quantityLabel(line.quantity, line.productGroup),
  }));
}

export function orderDateLabel(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return createdAt.slice(0, 10);
  return VN_DAY_MONTH.format(date);
}

function fold(text: string): string {
  return text.normalize("NFC").trim().toLowerCase();
}

export function projectOrders(orders: OrderView[], query: string): OrderRowView[] {
  const needle = fold(query);
  const rows: OrderRowView[] = [];
  for (const order of orders) {
    const searchText = fold(
      [
        order.code,
        order.quotationCode ?? "",
        order.customer.code,
        order.customer.name,
        order.brand ?? "",
        ...order.lines.flatMap((line) => [line.productCode, line.productName]),
      ].join(" "),
    );
    if (needle !== "" && !searchText.includes(needle)) continue;
    const placed = placeOrder(order);
    rows.push({
      id: order.id,
      code: order.code,
      tab: placed.tab,
      face: placed.face,
      faceLabel: FACE_LABEL[placed.face],
      dateLabel: orderDateLabel(order.createdAt),
      customerName: order.customer.name,
      brandDisplay: orderBrandDisplay(order),
      quantityLabel: orderQuantityLabel(order),
      orderTotal: formatMoney(order.orderTotal),
      paidLabel: formatMoney(order.orderPaid),
      receivableLabel: formatMoney(order.orderReceivable),
      lines: listLines(order.lines),
      searchText,
    });
  }
  return rows;
}

export function canCreateOrder(actions: readonly string[]): boolean {
  return actions.includes("create_or_edit_draft");
}

export function canEditOrder(
  order: Pick<OrderView, "state" | "purchaseNoted" | "lines">,
  actions: readonly string[],
): boolean {
  if (order.state === "cancel") return false;
  if (order.state === "draft") return actions.includes("create_or_edit_draft");
  const hasChildProgress =
    order.purchaseNoted ||
    order.lines.some(
      (line) => line.ledger.received > 0 || line.ledger.produced > 0 || line.ledger.delivered > 0,
    );
  if (hasChildProgress) return false;
  return actions.includes("update_items_on_confirmed_order");
}

export function viewActions(
  order: Pick<OrderView, "state" | "purchaseNoted" | "lines" | "printed">,
  actions: readonly string[],
): ViewActions {
  return {
    edit: canEditOrder(order, actions),
    confirm: order.state === "draft" && actions.includes("confirm_sales_order"),
    cancelDraft: order.state === "draft" && actions.includes("cancel_draft_order"),
    cancelConfirmed:
      order.state === "sale" &&
      !order.purchaseNoted &&
      actions.includes("cancel_confirmed_order_before_child_documents"),
    design:
      order.state !== "cancel" &&
      !(order.state === "sale" && order.purchaseNoted) &&
      order.printed &&
      actions.includes("attach_or_replace_design_file"),
  };
}

export function frameAlert(action: SalesActionData | undefined, drawer: FrameDrawer): FrameAlert | null {
  if (!action || action.status < 400 || !action.error) return null;
  if (drawer.kind === "view" && action.orderId && action.orderId !== drawer.orderId) return null;
  if (drawer.kind === "edit" && action.orderId && action.orderId !== drawer.orderId) return null;
  return {
    key: `${action.status}:${action.intent ?? ""}:${action.orderId}:${action.error}`,
    text: errorLabel(action.error),
    children: action.children,
  };
}

function toolRowLabel(printType: PrintType | null): string {
  return printType === "offset" ? labelFor("work_tool", "plate") : labelFor("entity", "print_tool");
}

export function drawerMoney(
  order: Pick<
    OrderView,
    "goods" | "toolAmount" | "printType" | "orderTotal" | "orderPaid" | "orderReceivable" | "refundDue"
  >,
): MoneyLine[] {
  const preVat = order.goods + order.toolAmount;
  const vat = order.orderTotal - preVat;
  const rows: MoneyLine[] = [{ label: "Tiền hàng", value: formatMoney(order.goods), strong: false }];
  if (order.toolAmount > 0) {
    rows.push({ label: toolRowLabel(order.printType), value: formatMoney(order.toolAmount), strong: false });
  }
  rows.push(
    { label: "VAT 8%", value: formatMoney(vat), strong: false, underline: true },
    {
      label: labelFor("money", "amount_to_collect"),
      value: formatMoney(order.orderTotal),
      strong: true,
      testId: "sales-money-total",
    },
    {
      label: labelFor("money", "order_paid"),
      value: formatMoney(order.orderPaid),
      strong: false,
      underline: true,
      testId: "sales-money-paid",
    },
    {
      label: labelFor("money", "order_receivable"),
      value: formatMoney(order.orderReceivable),
      strong: true,
      testId: "sales-money-receivable",
    },
  );
  if (order.refundDue > 0) {
    rows.push({
      label: "Cần hoàn khách",
      value: formatMoney(order.refundDue),
      strong: true,
      testId: "sales-money-refund",
    });
  }
  return rows;
}

export function parseDraftQtyMicros(raw: string, group: ProductGroup): number | null {
  try {
    return parseQuantityMicros(raw, group);
  } catch {
    return null;
  }
}

export function linePreviewAmount(
  line: Pick<CreateLine, "quantity" | "unitPrice">,
  group: ProductGroup | null,
): number {
  const price = Number(line.unitPrice);
  if (!Number.isInteger(price) || price <= 0) return 0;
  if (group !== null) {
    const micros = parseDraftQtyMicros(line.quantity, group);
    return micros === null ? 0 : lineGoodsFromMicros(micros, price);
  }
  const qty = Number(line.quantity);
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  return Math.round(qty * price);
}

export function createLineAmount(
  line: Pick<CreateLine, "quantity" | "unitPrice">,
  group: ProductGroup | null = null,
): string {
  return formatMoney(linePreviewAmount(line, group));
}

export function draftToolAmount(
  draft: Pick<CreateDraft, "orderType" | "cylinderQuantity" | "cylinderUnitPrice" | "plateFee">,
  printType: PrintType | null,
): number {
  if (printType === "rotogravure" && draft.orderType === "new_print") {
    const cylQty = Number(draft.cylinderQuantity) || 0;
    const cylPrice = Number(draft.cylinderUnitPrice) || 0;
    if (!Number.isInteger(cylQty) || cylQty < 0 || !Number.isInteger(cylPrice) || cylPrice < 0) {
      return 0;
    }
    return toolTotal({ cylinderQuantity: cylQty, cylinderUnitPrice: cylPrice, plateFee: 0 });
  }
  if (printType === "offset" && draft.orderType === "new_print") {
    const plate = Number(draft.plateFee) || 0;
    return Number.isInteger(plate) && plate >= 0 ? plate : 0;
  }
  return 0;
}

export function createPreview(
  lines: readonly Pick<CreateLine, "quantity" | "unitPrice">[],
  group: ProductGroup | null = null,
  toolAmount = 0,
  printType: PrintType | null = null,
  paid = 0,
  state: OrderState = "draft",
): MoneyLine[] {
  const goods = lines.reduce((sum, line) => sum + linePreviewAmount(line, group), 0);
  const total = orderTotal(goods, toolAmount);
  const vat = total - (goods + toolAmount);
  const receivable = state === "sale" ? Math.max(0, total - paid) : 0;
  const refundDue = state === "sale" ? Math.max(0, paid - total) : 0;
  const rows: MoneyLine[] = [{ label: "Tiền hàng", value: formatMoney(goods), strong: false }];
  if (toolAmount > 0) {
    rows.push({ label: toolRowLabel(printType), value: formatMoney(toolAmount), strong: false });
  }
  rows.push(
    { label: "VAT 8%", value: formatMoney(vat), strong: false, underline: true },
    { label: labelFor("money", "amount_to_collect"), value: formatMoney(total), strong: true },
    { label: labelFor("money", "order_paid"), value: formatMoney(paid), strong: false, underline: true },
    { label: labelFor("money", "order_receivable"), value: formatMoney(receivable), strong: true },
  );
  if (refundDue > 0) {
    rows.push({ label: "Cần hoàn khách", value: formatMoney(refundDue), strong: true });
  }
  return rows;
}

export function draftLinesGroupAndPrint(
  lines: readonly Pick<CreateLine, "productId">[],
  byProductId: Map<string, OptionProduct>,
): { group: ProductGroup | null; printType: PrintType | null } {
  for (const line of lines) {
    const product = byProductId.get(line.productId);
    if (product) return { group: product.productGroup, printType: product.printType };
  }
  return { group: null, printType: null };
}

function serializeLines(
  lines: readonly (CreateLine & { id?: string })[],
  group: ProductGroup | null,
): string {
  return JSON.stringify(
    lines.map((line) => {
      const micros = group !== null ? parseDraftQtyMicros(line.quantity, group) : null;
      const quantity = micros !== null ? microsToQuantity(micros) : Number(line.quantity);
      const unitPrice = line.unitPrice.trim() === "" ? null : Number(line.unitPrice);
      return {
        ...(line.id ? { id: line.id } : {}),
        productId: line.productId,
        quantity,
        unitPrice,
        deliveryDate: line.deliveryDate.trim() === "" ? null : line.deliveryDate.trim(),
        ...(line.designFileKey && line.designFileKey.trim() !== ""
          ? { designFileKey: line.designFileKey.trim() }
          : {}),
      };
    }),
  );
}

export function createFormFields(
  draft: CreateDraft,
  group: ProductGroup | null = null,
): CreatePostFields {
  return {
    customerId: draft.customerId,
    brand: draft.brand,
    orderType: draft.orderType,
    designFileKey: draft.designFileKey,
    note: draft.note,
    cylinderQuantity: draft.cylinderQuantity || "0",
    cylinderUnitPrice: draft.cylinderUnitPrice || "0",
    plateFee: draft.plateFee || "0",
    linesJson: serializeLines(draft.lines, group),
  };
}

export function editFormFields(
  draft: EditDraft,
  group: ProductGroup | null = null,
): EditPostFields {
  return {
    orderId: draft.orderId,
    reason: draft.reason,
    ...createFormFields(draft, group),
  };
}

export function draftFromOrder(order: OrderView): EditDraft {
  return {
    orderId: order.id,
    state: order.state,
    customerId: order.customer.id,
    lockCustomer: order.state === "sale" || order.orderPaid > 0,
    brand: order.brand ?? "",
    orderType: order.orderType ?? "",
    designFileKey: order.designFileKey ?? "",
    note: order.note ?? "",
    cylinderQuantity: String(order.tool.cylinderQuantity),
    cylinderUnitPrice: String(order.tool.cylinderUnitPrice),
    plateFee: String(order.tool.plateFee),
    reason: "",
    needsReason: order.state === "sale",
    orderPaid: order.orderPaid,
    lines: order.lines.map((line) => ({
      key: line.id,
      id: line.id,
      productId: line.productId,
      productName: line.productName,
      quantity: formatMicrosQuantity(line.quantityMicros),
      unitPrice: line.unitPrice === null ? "" : String(line.unitPrice),
      deliveryDate: line.deliveryDate ?? "",
      designFileKey: line.designFileKey ?? "",
      locked:
        order.purchaseNoted ||
        line.ledger.received > 0 ||
        line.ledger.produced > 0 ||
        line.ledger.delivered > 0,
    })),
  };
}

export function emptyDraft(): CreateDraft {
  return {
    customerId: "",
    brand: "",
    orderType: "",
    designFileKey: "",
    note: "",
    cylinderQuantity: "0",
    cylinderUnitPrice: "0",
    plateFee: "0",
    lines: [],
  };
}
