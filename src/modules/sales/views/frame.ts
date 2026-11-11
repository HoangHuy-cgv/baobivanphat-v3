import { matchesQuery } from "../../platform/public.ts";
import {
  lineGoods,
  VAT_RATE,
  withVat,
  type OrderLineView,
  type OrderType,
  type OrderView,
  type ProductGroup,
  type Route,
} from "../model/order.ts";
import { CHILD_LABEL, GROUP_UNIT, SALES_ERROR_LABEL } from "./labels.ts";
import type { SalesActionData } from "./sales-action.ts";

export type SalesTab = "open" | "done" | "cancel";

export type OrderFace = "draft" | "sale" | "delivered" | "done" | "cancel";

export type Placement = { tab: SalesTab; face: OrderFace };

export const FACE_LABEL: Record<OrderFace, string> = {
  draft: "Báo giá nháp",
  sale: "Đã chốt",
  delivered: "Đã giao đủ",
  done: "Hoàn thành",
  cancel: "Đã hủy",
};

export const SALES_TABS: readonly { id: SalesTab; label: string; testId: string }[] = [
  { id: "open", label: "Đang xử lý", testId: "sales-tab-open" },
  { id: "done", label: "Hoàn thành", testId: "sales-tab-done" },
  { id: "cancel", label: "Đã hủy", testId: "sales-tab-cancel" },
];

export type ListLine = { name: string; quantityLabel: string };

export type OrderRowView = {
  id: string;
  code: string;
  state: OrderView["state"];
  dateLabel: string;
  customerName: string;
  lines: ListLine[];
  face: OrderFace;
  faceLabel: string;
  collect: string;
  paid: string;
  receivable: string;
};

export type FrameDrawer =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "view"; orderId: string }
  | { kind: "edit"; orderId: string };

export type FrameAlert = {
  message: string;
  code: string;
  children: { kind: string; label: string; code: string | null }[];
};

export type ViewActions = {
  confirm: boolean;
  cancelDraft: boolean;
  cancelSale: boolean;
};

export type MoneyLine = { label: string; value: string; strong: boolean; testId?: string };

export type CreateLine = {
  productId: string;
  name: string;
  productGroup: ProductGroup;
  quantity: string;
  unitPrice: string;
};

export type CreateDraft = {
  customerId: string;
  brand: string;
  group: ProductGroup | null;
  orderType: OrderType | "";
  pickerProductId: string;
  lines: CreateLine[];
  note: string;
};

export type CreatePostFields = {
  customerId: string;
  brand: string;
  orderType: string;
  lines: string;
};

export type EditLine = CreateLine & {
  id: string | null;
  route: Route | null;
  deliveryDate: string | null;
};

export type EditDraft = {
  customerId: string;
  brand: string;
  reason: string;
  group: ProductGroup | null;
  pickerProductId: string;
  lines: EditLine[];
  lockCustomer: boolean;
  needsReason: boolean;
  designFileKey: string | null;
};

export type EditPostFields = {
  customerId: string;
  brand: string;
  reason: string;
  lines: string;
};

const DASH = "—";

function dong(value: number): string {
  return `${value.toLocaleString("vi-VN")} đ`;
}

function grouped(value: number): string {
  return value.toLocaleString("vi-VN");
}

function positiveInt(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  return Number(value);
}

function linePreviewGoods(line: Pick<CreateLine, "quantity" | "unitPrice">): number | null {
  const quantity = positiveInt(line.quantity);
  const price = positiveInt(line.unitPrice);
  if (quantity === null || price === null) return null;
  return lineGoods(quantity, price);
}

function labelOf(table: object, code: string): string {
  if (!(code in table)) return code;
  const value: unknown = Reflect.get(table, code);
  return typeof value === "string" ? value : code;
}

function postedHere(drawer: FrameDrawer, orderId: string): boolean {
  switch (drawer.kind) {
    case "closed":
      return false;
    case "create":
      return orderId === "";
    case "view":
    case "edit":
      return orderId === drawer.orderId;
    default: {
      const unreachable: never = drawer;
      return unreachable;
    }
  }
}

function datePart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const found = parts.find((part) => part.type === type);
  return found === undefined ? "" : found.value;
}

export function placeOrder(
  order: Pick<OrderView, "state" | "full" | "orderReceivable">,
): Placement {
  if (order.state === "cancel") return { tab: "cancel", face: "cancel" };
  if (order.full && order.orderReceivable === 0) return { tab: "done", face: "done" };
  if (order.full) return { tab: "open", face: "delivered" };
  switch (order.state) {
    case "draft":
      return { tab: "open", face: "draft" };
    case "sale":
      return { tab: "open", face: "sale" };
    default: {
      const unreachable: never = order.state;
      return unreachable;
    }
  }
}

export function quantityLabel(quantity: number, group: ProductGroup): string {
  return `${grouped(quantity)} ${GROUP_UNIT[group]}`;
}

export function listLines(
  lines: readonly Pick<OrderLineView, "productName" | "productGroup" | "ledger">[],
): ListLine[] {
  return lines.map((line) => ({
    name: line.productName,
    quantityLabel: quantityLabel(line.ledger.ordered, line.productGroup),
  }));
}

export function orderDateLabel(createdAt: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(createdAt));
  return `${datePart(parts, "day")}/${datePart(parts, "month")}/${datePart(parts, "year")}`;
}

export function orderMatches(
  order: Pick<OrderView, "customer" | "brand" | "code">,
  query: string,
): boolean {
  return matchesQuery(query, [order.customer.name, order.brand, order.code]);
}

export function projectOrders(
  orders: readonly OrderView[],
  tab: SalesTab,
  query: string,
): OrderRowView[] {
  const rows: OrderRowView[] = [];
  for (const order of orders) {
    const placement = placeOrder(order);
    if (placement.tab !== tab || !orderMatches(order, query)) continue;
    rows.push({
      id: order.id,
      code: order.code,
      state: order.state,
      dateLabel: orderDateLabel(order.createdAt),
      customerName: order.customer.name,
      lines: listLines(order.lines),
      face: placement.face,
      faceLabel: FACE_LABEL[placement.face],
      collect: grouped(order.amountToCollect),
      paid: grouped(order.orderPaid),
      receivable: grouped(order.orderReceivable),
    });
  }
  return rows;
}

export function canCreateOrder(actions: readonly string[]): boolean {
  return actions.includes("create_or_edit_draft");
}

export function canEditOrder(
  order: Pick<OrderView, "state" | "purchaseNoted">,
  actions: readonly string[],
): boolean {
  switch (order.state) {
    case "draft":
      return actions.includes("create_or_edit_draft");
    case "sale":
      return !order.purchaseNoted && actions.includes("update_items_on_confirmed_order");
    case "cancel":
      return false;
    default: {
      const unreachable: never = order.state;
      return unreachable;
    }
  }
}

export function viewActions(order: Pick<OrderView, "state">, actions: readonly string[]): ViewActions {
  return {
    confirm: order.state === "draft" && actions.includes("create_or_edit_draft"),
    cancelDraft: order.state === "draft" && actions.includes("cancel_or_close_draft"),
    cancelSale: order.state === "sale" && actions.includes("cancel_confirmed_order"),
  };
}

export function frameAlert(action: SalesActionData | undefined, drawer: FrameDrawer): FrameAlert | null {
  if (action?.error === undefined || !postedHere(drawer, action.orderId)) return null;
  return {
    message: labelOf(SALES_ERROR_LABEL, action.error),
    code: action.error,
    children: (action.children ?? []).map((child) => ({
      kind: child.kind,
      label: labelOf(CHILD_LABEL, child.kind),
      code: child.code,
    })),
  };
}

export function drawerMoney(order: OrderView): MoneyLine[] {
  const exVat = order.goods + order.toolAmount;
  const vat = order.orderTotal - exVat;
  const missing = order.missingPrice;
  return [
    { label: "Tổng tiền", value: missing ? "Chưa có giá" : dong(exVat), strong: false },
    { label: `VAT ${order.vatRate}%`, value: missing ? "Chưa có giá" : dong(vat), strong: false },
    {
      label: "Tổng cần thanh toán",
      value: missing ? "Chưa có giá" : dong(order.amountToCollect),
      strong: false,
      testId: "sales-detail-collect",
    },
    { label: "Đã thu", value: dong(order.orderPaid), strong: false, testId: "sales-detail-paid" },
    {
      label: "Còn phải thu",
      value: dong(order.orderReceivable),
      strong: true,
      testId: "sales-detail-receivable",
    },
  ];
}

export function createLineAmount(line: Pick<CreateLine, "quantity" | "unitPrice">): string {
  const goods = linePreviewGoods(line);
  return goods === null ? DASH : grouped(goods);
}

export function createPreview(lines: readonly Pick<CreateLine, "quantity" | "unitPrice">[]): MoneyLine[] {
  let goods = 0;
  let priced = lines.length > 0;
  for (const line of lines) {
    const amount = linePreviewGoods(line);
    if (amount === null) {
      priced = false;
      break;
    }
    goods += amount;
  }
  const total = priced ? withVat(goods) : 0;
  return [
    { label: "Tổng tiền", value: priced ? dong(goods) : DASH, strong: false },
    { label: `VAT ${VAT_RATE}%`, value: priced ? dong(total - goods) : DASH, strong: false },
    { label: "Tổng cần thanh toán", value: priced ? dong(total) : DASH, strong: false },
    { label: "Đã thu", value: dong(0), strong: false },
    { label: "Còn phải thu", value: priced ? dong(total) : DASH, strong: true },
  ];
}

export function createFormFields(draft: CreateDraft): CreatePostFields {
  return {
    customerId: draft.customerId,
    brand: draft.brand,
    orderType: draft.orderType,
    lines: JSON.stringify(
      draft.lines.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
    ),
  };
}

export function editFormFields(draft: EditDraft): EditPostFields {
  return {
    customerId: draft.customerId,
    brand: draft.brand,
    reason: draft.reason,
    lines: JSON.stringify(
      draft.lines.map((line) => ({
        id: line.id,
        productId: line.productId,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        route: line.route,
        deliveryDate: line.deliveryDate,
      })),
    ),
  };
}

export function draftFromOrder(order: OrderView): EditDraft {
  return {
    customerId: order.customer.id,
    brand: order.brand ?? "",
    reason: "",
    group: null,
    pickerProductId: "",
    lockCustomer: order.state === "sale",
    needsReason: order.state === "sale",
    designFileKey: order.designFileKey,
    lines: order.lines.map((line) => ({
      id: line.id,
      productId: line.productId,
      name: line.productName,
      productGroup: line.productGroup,
      quantity: String(line.quantity),
      unitPrice: line.unitPrice === null ? "" : String(line.unitPrice),
      route: line.route,
      deliveryDate: line.deliveryDate,
    })),
  };
}

export function emptyDraft(): CreateDraft {
  return {
    customerId: "",
    brand: "",
    group: null,
    orderType: "",
    pickerProductId: "",
    lines: [],
    note: "",
  };
}
