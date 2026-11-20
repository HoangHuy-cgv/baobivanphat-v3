import { and, asc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listSalespeople } from "../../access/public.ts";
import {
  listCustomers,
  loyaltyDiscountBps,
  loyaltyTierForRevenue,
  physicalSpecsEqual,
  readCustomer,
  readProducts,
  type CatalogProduct,
  type ProductSpec,
} from "../../catalog/public.ts";
import { readPaidAmountsForOrders } from "../../cash/public.ts";
import { allocateCode, textOrNull, type Env } from "../../platform/public.ts";
import { liveSupplyChildren } from "../../supply/public.ts";
import { quotation, quotationLine, salesOrder, salesOrderLine } from "../schema.ts";
import {
  CUSTOM_OWNED_GROUPS,
  SalesError,
  lineGoodsFromMicros,
  loyaltyYearWindow,
  microsToQuantity,
  needsBrand,
  orderPrintType,
  parseOrderState,
  parseOrderType,
  parsePaymentMode,
  parsePrintType,
  parseProductGroup,
  parseQuantityMicros,
  parseUnitPrice,
  toolTotal,
  validateOrderCohesion,
  validateToolCharge,
  type OrderType,
  type PaymentMode,
  type OrderView,
  type PrintType,
  type LiveChild,
  type ProductGroup,
  type SalesErrorCode,
} from "../model/order.ts";
import { buildOrderView, type StoredLine, type StoredOrder } from "./order-view.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const DRAFT_ACTION = "create_or_edit_draft" as const;

export function dbFor(env: Env) {
  return drizzle(env.DB, {
    schema: { quotation, quotationLine, salesOrder, salesOrderLine },
  });
}

type PricedLineRow = { quantityMicros: number; unitPrice: number | null };

type ToolRow = { cylinderQuantity: number; cylinderUnitPrice: number; plateFee: number };

function goodsOf(lines: readonly PricedLineRow[]): number {
  return lines.reduce(
    (sum, line) =>
      sum + (line.unitPrice === null ? 0 : lineGoodsFromMicros(line.quantityMicros, line.unitPrice)),
    0,
  );
}

function preVatOf(order: ToolRow, lines: readonly PricedLineRow[]): number {
  return goodsOf(lines) + toolTotal(order);
}

export async function trailingRevenueByCustomer(
  env: Env,
  customerIds: readonly string[],
  at: Date,
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const ids = [...new Set(customerIds)];
  for (const id of ids) out.set(id, 0);
  if (ids.length === 0) return out;
  const { start, end } = loyaltyYearWindow(at);
  const db = dbFor(env);
  const rows = await db
    .select()
    .from(salesOrder)
    .where(
      and(
        inArray(salesOrder.customerId, ids),
        ne(salesOrder.state, "cancel"),
        gte(salesOrder.createdAt, start),
        lte(salesOrder.createdAt, end),
      ),
    )
    .all();
  if (rows.length === 0) return out;
  const linesByOrder = new Map<string, PricedLineRow[]>();
  const lineRows = await db
    .select({
      orderId: salesOrderLine.orderId,
      quantityMicros: salesOrderLine.quantityMicros,
      unitPrice: salesOrderLine.unitPrice,
    })
    .from(salesOrderLine)
    .where(
      inArray(
        salesOrderLine.orderId,
        rows.map((row) => row.id),
      ),
    )
    .all();
  for (const line of lineRows) {
    const list = linesByOrder.get(line.orderId) ?? [];
    list.push(line);
    linesByOrder.set(line.orderId, list);
  }
  for (const row of rows) {
    out.set(row.customerId, (out.get(row.customerId) ?? 0) + preVatOf(row, linesByOrder.get(row.id) ?? []));
  }
  return out;
}

export async function customerTrailingRevenue(
  env: Env,
  customerId: string,
  at: Date,
): Promise<number> {
  const revenue = await trailingRevenueByCustomer(env, [customerId], at);
  return revenue.get(customerId) ?? 0;
}

export function fail(error: SalesError): Response {
  if (error.code === "product_not_found" || error.code === "order_not_found") {
    return json({ error: error.code }, 404);
  }
  if (error.code === "live_children") {
    return json({ error: error.code }, 409);
  }
  return json({ error: error.code }, 400);
}

function failCode(code: SalesErrorCode): Response {
  return fail(new SalesError(code, code));
}

function asOrder(row: typeof salesOrder.$inferSelect, liveChildren: LiveChild[]): StoredOrder {
  return {
    id: row.id,
    code: row.code,
    quotationId: row.quotationId ?? null,
    customerId: row.customerId,
    brand: row.brand,
    paymentMode: parsePaymentMode(row.paymentMode),
    vatRate: row.vatRate,
    orderType: row.orderType === null ? null : parseOrderType(row.orderType),
    designFileKey: row.designFileKey,
    state: parseOrderState(row.state),
    createdAt: row.createdAt,
    liveChildren,
    invoiced: row.invoiced ?? false,
    note: row.note ?? null,
    cylinderQuantity: row.cylinderQuantity,
    cylinderUnitPrice: row.cylinderUnitPrice,
    plateFee: row.plateFee,
    discountRateBps: row.discountRateBps,
    updatedAt: row.updatedAt,
  };
}

function asLine(row: typeof salesOrderLine.$inferSelect): StoredLine {
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    productName: row.productName,
    productGroup: parseProductGroup(row.productGroup),
    printType: parsePrintType(row.printType),
    route: row.route === null ? null : (row.route as StoredLine["route"]),
    quantity: microsToQuantity(row.quantityMicros),
    quantityMicros: row.quantityMicros,
    unitPrice: row.unitPrice,
    deliveryDate: row.deliveryDate,
    designFileKey: row.designFileKey ?? null,
    specJson: row.specJson,
    bomVersion: row.bomVersion,
  };
}

export async function loadBundle(env: Env, orderId: string) {
  const db = dbFor(env);
  const found = await db.select().from(salesOrder).where(eq(salesOrder.id, orderId)).get();
  if (!found) return null;
  const children = await liveSupplyChildren(env, [found.id]);
  const order = asOrder(found, children.get(found.id) ?? []);
  const lineRows = await db
    .select()
    .from(salesOrderLine)
    .where(eq(salesOrderLine.orderId, orderId))
    .all();
  const lines = lineRows.map(asLine);
  return { order, lines };
}

async function quotationCodesFor(env: Env, quotationIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (quotationIds.length === 0) return map;
  const rows = await dbFor(env)
    .select({ id: quotation.id, code: quotation.code })
    .from(quotation)
    .where(inArray(quotation.id, quotationIds))
    .all();
  for (const row of rows) map.set(row.id, row.code);
  return map;
}

export async function viewOf(
  env: Env,
  bundle: { order: StoredOrder; lines: StoredLine[] },
): Promise<OrderView> {
  const customers = await listCustomers(env);
  const customer = customers.find((entry) => entry.id === bundle.order.customerId);
  const people = await listSalespeople(env);
  const salesperson = people.find((person) => person.id === customer?.salespersonId)?.name ?? null;
  const products = await readProducts(
    env,
    bundle.lines.map((line) => line.productId),
  );
  const codes = new Map<string, string>();
  let hasPendingPlateFee = false;
  for (const [id, product] of products) {
    codes.set(id, product.code);
    if (product.pendingPlateFee > 0) hasPendingPlateFee = true;
  }
  const paidMap = await readPaidAmountsForOrders(env, [bundle.order.id]);
  const quoteCodes = bundle.order.quotationId
    ? await quotationCodesFor(env, [bundle.order.quotationId])
    : new Map<string, string>();
  return buildOrderView(
    bundle.order,
    {
      id: bundle.order.customerId,
      code: customer?.code ?? "",
      name: customer?.name ?? "",
    },
    salesperson,
    bundle.lines,
    codes,
    {
      orderPaid: paidMap.get(bundle.order.id) ?? 0,
      quotationCode: bundle.order.quotationId ? (quoteCodes.get(bundle.order.quotationId) ?? null) : null,
      hasPendingPlateFee,
    },
  );
}

export async function reloadOrder(env: Env, orderId: string): Promise<Response> {
  const fresh = await loadBundle(env, orderId);
  if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
  return json({ order: await viewOf(env, fresh) }, 200);
}

export function ownOrder(
  role: string,
  employeeId: string,
  salespersonId: string | null,
): boolean {
  if (role !== "sales") return true;
  return salespersonId !== null && salespersonId === employeeId;
}

async function touchesForeignCustomer(
  env: Env,
  session: { role: string; employeeId: string },
  customerId: string,
): Promise<boolean> {
  if (session.role !== "sales") return false;
  const customer = await readCustomer(env, customerId);
  return (
    customer !== null &&
    customer.active &&
    !ownOrder(session.role, session.employeeId, customer.salespersonId)
  );
}

type ScopedBundle<B = NonNullable<Awaited<ReturnType<typeof loadBundle>>>> =
  | { kind: "missing" }
  | { kind: "outside"; bundle: B }
  | { kind: "ok"; bundle: B };

export async function scopedBundle(
  env: Env,
  session: { role: string; employeeId: string },
  orderId: string,
): Promise<ScopedBundle> {
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return { kind: "missing" };
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) {
    return { kind: "outside", bundle };
  }
  return { kind: "ok", bundle };
}

type ParsedLine = {
  product: CatalogProduct;
  quantityMicros: number;
  unitPrice: number;
  deliveryDate: string | null;
  designFileKey: string | null;
};

export function parseToolAmount(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const amount = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new SalesError("invalid_tool_charge", "a tool amount is a whole number at zero or above");
  }
  return amount;
}

function productIdOf(line: unknown): string {
  if (typeof line !== "object" || line === null) return "";
  if (!("productId" in line)) return "";
  const productId: unknown = line.productId;
  return typeof productId === "string" ? productId : "";
}

export function assertSalesLinePrice(
  role: string,
  product: CatalogProduct,
  suppliedPrice: number | null,
): void {
  if (role !== "sales" || suppliedPrice === null || product.sellingPrice === null) return;
  if (product.productGroup === "tui_ngcs") {
    if (suppliedPrice < product.sellingPrice) {
      throw new SalesError(
        "invalid_unit_price",
        "sales cannot price a tui_ngcs line below its catalog selling price",
      );
    }
    return;
  }
  if (suppliedPrice !== product.sellingPrice) {
    throw new SalesError(
      "invalid_unit_price",
      "sales inherits catalog selling price on custom and bulk non-stock products",
    );
  }
}

export function hasMixedPhysicalSpecs(specs: readonly ProductSpec[]): boolean {
  const baseSpec = specs[0];
  if (!baseSpec) return false;
  return specs.slice(1).some((spec) => !physicalSpecsEqual(baseSpec, spec));
}

function parseLineInput(
  raw: unknown,
  products: Map<string, CatalogProduct>,
  role: string,
): ParsedLine {
  if (raw === null || typeof raw !== "object") {
    throw new SalesError("invalid_quantity", "a line names a product and a quantity");
  }
  const body = raw as Record<string, unknown>;
  const productId = typeof body.productId === "string" ? body.productId : "";
  const product = products.get(productId);
  if (!product) throw new SalesError("product_not_found", `${productId} names no stored product`);
  if (!product.active) {
    throw new SalesError("product_not_saleable", `${product.code} left the active list`);
  }
  const quantityMicros = parseQuantityMicros(body.quantity, product.productGroup);
  const suppliedPrice = parseUnitPrice(body.unitPrice ?? null);
  assertSalesLinePrice(role, product, suppliedPrice);
  const price = suppliedPrice ?? product.sellingPrice;
  if (price === null || price <= 0) {
    throw new SalesError("line_missing_price", `${product.name} has no catalog selling price yet`);
  }
  return {
    product,
    quantityMicros,
    unitPrice: price,
    deliveryDate: textOrNull(body.deliveryDate),
    designFileKey: product.printType === "no_print" ? null : textOrNull(body.designFileKey),
  };
}

type CreateInput = {
  customer: NonNullable<Awaited<ReturnType<typeof readCustomer>>>;
  parsed: ParsedLine[];
  brand: string | null;
  note: string | null;
  orderType: OrderType | null;
  designFileKey: string | null;
  tool: { cylinderQuantity: number; cylinderUnitPrice: number; plateFee: number };
};

async function parseCreateInput(
  env: Env,
  session: { role: string; employeeId: string },
  raw: Record<string, unknown>,
): Promise<CreateInput> {
  if (typeof raw.customerId !== "string") {
    throw new SalesError("invalid_customer", "an order names its customer");
  }
  const customer = await readCustomer(env, raw.customerId);
  if (!customer || !customer.active) {
    throw new SalesError("invalid_customer", `${String(raw.customerId)} is no active customer`);
  }
  if (!ownOrder(session.role, session.employeeId, customer.salespersonId)) {
    throw new SalesError("invalid_customer", "that customer belongs to another book");
  }
  const rawLines = Array.isArray(raw.lines) ? raw.lines : [];
  if (rawLines.length === 0) throw new SalesError("empty_order", "an order carries at least one line");
  const ids = [...new Set(rawLines.map(productIdOf))];
  const products = await readProducts(env, ids);
  const parsed = rawLines.map((line) => parseLineInput(line, products, session.role));

  const cohesion = validateOrderCohesion(
    parsed.map((line) => ({
      productGroup: line.product.productGroup,
      printType: line.product.printType,
      route: null,
      productId: line.product.id,
    })),
    customer.id,
    products,
  );
  if (cohesion) throw new SalesError(cohesion, cohesion);
  const group = parsed[0]?.product.productGroup;
  if (
    group &&
    (CUSTOM_OWNED_GROUPS as readonly string[]).includes(group) &&
    hasMixedPhysicalSpecs(parsed.map((line) => line.product.spec))
  ) {
    throw new SalesError("mixed_spec", "custom order lines must share one physical spec");
  }

  const printType = orderPrintType(
    parsed.map((line) => ({ productGroup: line.product.productGroup, printType: line.product.printType, route: null })),
  );
  const isBulk = needsBrand(
    parsed.map((line) => ({ productGroup: line.product.productGroup })),
  );
  const brand = isBulk ? textOrNull(raw.brand) : null;
  if (isBulk && brand === null) {
    throw new SalesError("missing_brand", "bulk order needs a brand");
  }
  const note = textOrNull(raw.note);
  const orderType = parseOrderType(raw.orderType ?? null);
  const designFileKey = printType === "no_print" ? null : textOrNull(raw.designFileKey);
  const tool = {
    cylinderQuantity: parseToolAmount(raw.cylinderQuantity),
    cylinderUnitPrice: parseToolAmount(raw.cylinderUnitPrice),
    plateFee: parseToolAmount(raw.plateFee),
  };
  const allowOffsetPlateFee = parsed.some((line) => line.product.pendingPlateFee > 0);
  if (printType !== null) {
    const toolError = validateToolCharge(printType, orderType, tool, allowOffsetPlateFee);
    if (toolError) throw new SalesError(toolError, toolError);
  }

  return { customer, parsed, brand, note, orderType, designFileKey, tool };
}

type PersistOrderLineInput = {
  productId: string;
  productName: string;
  productGroup: ProductGroup;
  printType: PrintType;
  quantityMicros: number;
  unitPrice: number | null;
  deliveryDate: string | null;
  designFileKey: string | null;
  specJson: string;
};

type PersistOrderInput = {
  quotationId: string | null;
  customerId: string;
  brand: string | null;
  paymentMode: PaymentMode;
  orderType: OrderType | null;
  designFileKey: string | null;
  note: string | null;
  tool: {
    cylinderQuantity: number;
    cylinderUnitPrice: number;
    plateFee: number;
  };
  lines: readonly PersistOrderLineInput[];
};

export async function persistOrderRecord(
  env: Env,
  input: PersistOrderInput,
  now: Date = new Date(),
): Promise<{ id: string; code: string }> {
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "DH" },
    requestId: `sales-order:${id}`,
  });
  const db = dbFor(env);
  const rateBps = loyaltyDiscountBps(
    loyaltyTierForRevenue(await customerTrailingRevenue(env, input.customerId, now)),
  );
  await db.insert(salesOrder).values({
    id,
    code: allocated.code,
    quotationId: input.quotationId,
    customerId: input.customerId,
    brand: input.brand,
    paymentMode: input.paymentMode,
    vatRate: 8,
    orderType: input.orderType,
    designFileKey: input.designFileKey,
    designFileAt: input.designFileKey ? now : null,
    state: "draft",
    invoiced: false,
    note: input.note,
    cylinderQuantity: input.tool.cylinderQuantity,
    cylinderUnitPrice: input.tool.cylinderUnitPrice,
    plateFee: input.tool.plateFee,
    discountRateBps: rateBps,
    createdAt: now,
    updatedAt: now,
  });
  for (const line of input.lines) {
    await db.insert(salesOrderLine).values({
      id: crypto.randomUUID(),
      orderId: id,
      productId: line.productId,
      productName: line.productName,
      productGroup: line.productGroup,
      printType: line.printType,
      route: null,
      quantity: microsToQuantity(line.quantityMicros),
      quantityMicros: line.quantityMicros,
      unitPrice: line.unitPrice,
      deliveryDate: line.deliveryDate,
      designFileKey: line.designFileKey,
      specJson: line.specJson,
      bomVersion: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return { id, code: allocated.code };
}

export type OrderSnapshot = {
  id: string;
  code: string;
  customerId: string;
  state: string;
};

export async function readOrderSnapshot(env: Env, orderId: string): Promise<OrderSnapshot | null> {
  const row = await dbFor(env)
    .select({
      id: salesOrder.id,
      code: salesOrder.code,
      customerId: salesOrder.customerId,
      state: salesOrder.state,
    })
    .from(salesOrder)
    .where(eq(salesOrder.id, orderId))
    .get();
  return row ?? null;
}

export async function readOrderCodes(
  env: Env,
  orderIds: readonly string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(orderIds.filter((id) => id !== ""))];
  if (unique.length === 0) return out;
  const rows = await dbFor(env)
    .select({ id: salesOrder.id, code: salesOrder.code })
    .from(salesOrder)
    .where(inArray(salesOrder.id, unique))
    .all();
  for (const row of rows) out.set(row.id, row.code);
  return out;
}

export async function readOrderCustomerIds(
  env: Env,
  orderIds: readonly string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(orderIds.filter((id) => id !== ""))];
  if (unique.length === 0) return out;
  const rows = await dbFor(env)
    .select({ id: salesOrder.id, customerId: salesOrder.customerId })
    .from(salesOrder)
    .where(inArray(salesOrder.id, unique))
    .all();
  for (const row of rows) out.set(row.id, row.customerId);
  return out;
}

async function persistOrder(env: Env, input: CreateInput): Promise<string> {
  const created = await persistOrderRecord(env, {
    quotationId: null,
    customerId: input.customer.id,
    brand: input.brand,
    paymentMode: input.customer.paymentMode,
    orderType: input.orderType,
    designFileKey: input.designFileKey,
    note: input.note,
    tool: input.tool,
    lines: input.parsed.map((line) => ({
      productId: line.product.id,
      productName: line.product.name,
      productGroup: line.product.productGroup,
      printType: line.product.printType,
      quantityMicros: line.quantityMicros,
      unitPrice: line.unitPrice,
      deliveryDate: line.deliveryDate,
      designFileKey: line.designFileKey,
      specJson: JSON.stringify(line.product.spec),
    })),
  });
  return created.id;
}

export async function listOrderViews(env: Env, onlySalesperson?: string): Promise<OrderView[]> {
  const db = dbFor(env);
  const rows = await db.select().from(salesOrder).orderBy(asc(salesOrder.code)).all();
  const customers = await listCustomers(env);
  const byCustomer = new Map(customers.map((entry) => [entry.id, entry]));
  const visible = rows
    .reverse()
    .filter((row) => {
      const customer = byCustomer.get(row.customerId);
      if (onlySalesperson !== undefined) return customer?.salespersonId === onlySalesperson;
      return true;
    });
  const orderIds = visible.map((row) => row.id);
  const paidByOrder = await readPaidAmountsForOrders(env, orderIds);
  const childrenByOrder = await liveSupplyChildren(env, orderIds);
  const quotationIds = visible
    .map((row) => row.quotationId)
    .filter((id): id is string => typeof id === "string" && id !== "");
  const quoteCodes = await quotationCodesFor(env, quotationIds);
  const people = await listSalespeople(env);
  const allLineRows =
    orderIds.length === 0
      ? []
      : await db.select().from(salesOrderLine).where(inArray(salesOrderLine.orderId, orderIds)).all();
  const allProducts = await readProducts(
    env,
    [...new Set(allLineRows.map((line) => line.productId))],
  );
  const linesByOrder = new Map<string, StoredLine[]>();
  for (const row of allLineRows) {
    const list = linesByOrder.get(row.orderId) ?? [];
    list.push(asLine(row));
    linesByOrder.set(row.orderId, list);
  }
  const productCodes = new Map<string, string>();
  for (const [id, product] of allProducts) productCodes.set(id, product.code);

  const out: OrderView[] = visible.map((row) => {
    const order = asOrder(row, childrenByOrder.get(row.id) ?? []);
    const customer = byCustomer.get(order.customerId);
    const salesperson = people.find((person) => person.id === customer?.salespersonId)?.name ?? null;
    const lines = linesByOrder.get(order.id) ?? [];
    const hasPendingPlateFee = lines.some(
      (line) => (allProducts.get(line.productId)?.pendingPlateFee ?? 0) > 0,
    );
    return buildOrderView(
      order,
      {
        id: order.customerId,
        code: customer?.code ?? "",
        name: customer?.name ?? "",
      },
      salesperson,
      lines,
      productCodes,
      {
        orderPaid: paidByOrder.get(order.id) ?? 0,
        quotationCode: order.quotationId ? (quoteCodes.get(order.quotationId) ?? null) : null,
        hasPendingPlateFee,
      },
    );
  });
  return out;
}

export async function listOrders(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const orders = await listOrderViews(
    env,
    session.role === "sales" ? session.employeeId : undefined,
  );
  return json({ orders }, 200);
}

export async function loadOrderView(env: Env, orderId: string): Promise<OrderView | null> {
  const bundle = await loadBundle(env, orderId);
  return bundle === null ? null : viewOf(env, bundle);
}

export async function getOrder(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return failCode("order_not_found");
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) return forbidden();
  return json({ order: await viewOf(env, bundle) }, 200);
}

export async function createOrder(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, DRAFT_ACTION)) return forbidden();
  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new SalesError("invalid_customer", "an order names its customer");
    }
    let input: CreateInput;
    try {
      input = await parseCreateInput(env, session, raw);
    } catch (error) {
      if (
        error instanceof SalesError &&
        error.code === "invalid_customer" &&
        (await touchesForeignCustomer(env, session, String(raw.customerId ?? "")))
      ) {
        return forbidden();
      }
      throw error;
    }
    if (
      session.role === "sales" &&
      (input.tool.cylinderQuantity > 0 || input.tool.cylinderUnitPrice > 0 || input.tool.plateFee > 0)
    ) {
      return forbidden();
    }
    const id = await persistOrder(env, input);
    const bundle = await loadBundle(env, id);
    if (!bundle) return failCode("order_not_found");
    return json({ order: await viewOf(env, bundle) }, 201);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}
