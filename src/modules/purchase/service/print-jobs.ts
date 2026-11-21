import { listSupplierAllocations } from "../../cash/public.ts";
import { listPartners, readProducts } from "../../catalog/public.ts";
import type { Env } from "../../platform/public.ts";
import { listOrderViews, type OrderLineView, type OrderView } from "../../sales/public.ts";
import {
  cancelPrintJobRecord,
  createPrintJobRecord,
  listPrintJobRecords,
  parseMicros,
  printOutstandingMicros,
  readPrintJobRecord,
  recordPrintReturns,
  sendPrintJobRecord,
  setPrintJobInvoiced,
  stockBalanceMicros,
  SupplyError,
  toQuantity,
  type PrintJobRecord,
  type PrintLineInput,
  type PrintReturnInput,
  type PrintUnit,
} from "../../supply/public.ts";
import { json, optionalText, readBody, withSession } from "./session.ts";
import { loadViewContext, printJobView } from "./views.ts";

const SILK_GROUPS = ["tui_ngcs", "single_film_pouch"] as const;

export function isSilkLine(line: Pick<OrderLineView, "productGroup" | "printType">): boolean {
  return line.printType === "silk_screen" && (SILK_GROUPS as readonly string[]).includes(line.productGroup);
}

export function printUnitOf(line: Pick<OrderLineView, "productGroup">): PrintUnit {
  return line.productGroup === "tui_ngcs" ? "piece" : "kg";
}

export async function sentMicrosBySalesLine(env: Env, jobs?: PrintJobRecord[]): Promise<Map<string, number>> {
  const sent = new Map<string, number>();
  for (const job of jobs ?? (await listPrintJobRecords(env))) {
    if (job.state === "cancel") continue;
    for (const line of job.lines) sent.set(line.salesOrderLineId, (sent.get(line.salesOrderLineId) ?? 0) + line.sentMicros);
  }
  return sent;
}

async function silkSupplier(env: Env, requested: string | null): Promise<string> {
  const silk = (await listPartners(env)).filter(
    (partner) => partner.isSupplier && partner.active && partner.supplierKind === "silk",
  );
  if (requested !== null) {
    const found = silk.find((partner) => partner.id === requested);
    if (!found) throw new SupplyError("silk_supplier_missing", `${requested} is no active silk supplier`);
    return found.id;
  }
  const first = silk[0];
  if (!first) throw new SupplyError("silk_supplier_missing", "no active silk supplier exists");
  return first.id;
}

async function assertFreeStock(
  env: Env,
  jobs: readonly PrintJobRecord[],
  lines: readonly { productId: string; unit: PrintUnit; sentMicros: number }[],
): Promise<void> {
  const wanted = new Map<string, number>();
  for (const line of lines) {
    if (line.unit === "piece") wanted.set(line.productId, (wanted.get(line.productId) ?? 0) + line.sentMicros);
  }
  for (const [productId, micros] of wanted) {
    const atShop = jobs
      .filter((job) => job.state === "sent" || job.state === "partial")
      .flatMap((job) => job.lines)
      .filter((line) => line.productId === productId)
      .reduce((sum, line) => sum + printOutstandingMicros(line), 0);
    const free = (await stockBalanceMicros(env, "van_phat", null, productId)) - atShop;
    if (micros > free) {
      throw new SupplyError("negative_stock", `only ${toQuantity(Math.max(free, 0))} free pieces of ${productId}`);
    }
  }
}

async function respondWithJob(env: Env, id: string, status = 200): Promise<Response> {
  const record = await readPrintJobRecord(env, id);
  if (!record) throw new SupplyError("print_job_not_found", id);
  const context = await loadViewContext(env, record.lines.map((line) => line.salesOrderId));
  return json({ printJob: printJobView(record, context) }, status);
}

async function loadJob(env: Env, id: string): Promise<PrintJobRecord> {
  const record = await readPrintJobRecord(env, id);
  if (!record) throw new SupplyError("print_job_not_found", `${id} names no print job`);
  return record;
}

function optionalPrice(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const num = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof num !== "number" || !Number.isInteger(num) || num < 0) {
    throw new SupplyError("invalid_unit_price", "a print unit price is a whole number of at least zero");
  }
  return num;
}

export function createPrintJob(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true, action: "dispatch_to_silk_shop" }, async (session) => {
    const body = await readBody(request);
    if (!Array.isArray(body.lines) || body.lines.length === 0) {
      throw new SupplyError("invalid_purchase_line", "a print job carries at least one line");
    }
    const supplierId = await silkSupplier(env, optionalText(body.supplierId));
    const orders = await listOrderViews(env);
    const lineIndex = new Map<string, { order: OrderView; line: OrderLineView }>();
    for (const order of orders) for (const line of order.lines) lineIndex.set(line.id, { order, line });
    const jobs = await listPrintJobRecords(env);
    const sent = await sentMicrosBySalesLine(env, jobs);
    const found = body.lines.map((raw) => {
      const item = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const salesOrderLineId = optionalText(item.salesOrderLineId) ?? "";
      const hit = lineIndex.get(salesOrderLineId);
      if (!hit) throw new SupplyError("line_not_found", `${salesOrderLineId} names no sales order line`);
      return { item, ...hit };
    });
    const products = await readProducts(env, found.map((entry) => entry.line.productId));
    const seen = new Set<string>();
    const lines: PrintLineInput[] = found.map(({ item, order, line }) => {
      if (order.state !== "sale") throw new SupplyError("invalid_order_state", `${order.code} is not confirmed`);
      if (!isSilkLine(line)) throw new SupplyError("invalid_purchase_line", `${line.productName} is not silk-screen printed`);
      if (seen.has(line.id)) throw new SupplyError("invalid_purchase_line", `${line.productName} appears twice`);
      seen.add(line.id);
      const unit = printUnitOf(line);
      const sentMicros = parseMicros(item.quantity, unit);
      if ((sent.get(line.id) ?? 0) + sentMicros > line.quantityMicros) {
        throw new SupplyError("print_qty_exceeds_order", `${line.productName} would send more than ${order.code} holds`);
      }
      const catalogPrice = products.get(line.productId)?.silkPrintPrice ?? null;
      const unitPrice = line.productGroup === "tui_ngcs" ? catalogPrice : (optionalPrice(item.unitPrice) ?? null);
      return {
        salesOrderId: order.id,
        salesOrderLineId: line.id,
        productId: line.productId,
        name: line.productName,
        unit,
        sentMicros,
        unitPrice,
      };
    });
    await assertFreeStock(env, jobs, lines);
    const record = await createPrintJobRecord(env, session.actor, session.employeeId, {
      supplierId,
      note: optionalText(body.note),
      send: body.draft !== true,
      lines,
    });
    return respondWithJob(env, record.id, 201);
  });
}

export function getPrintJob(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "see_supplier_prices_and_payables" }, async () =>
    respondWithJob(env, (await loadJob(env, id)).id),
  );
}

export function sendPrintJob(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "dispatch_to_silk_shop" }, async (session) => {
    const record = await loadJob(env, id);
    if (record.state === "job_draft") await assertFreeStock(env, await listPrintJobRecords(env), record.lines);
    await sendPrintJobRecord(env, session.actor, record);
    return respondWithJob(env, record.id);
  });
}

export function returnPrintJob(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "post_print_return" }, async (session) => {
    const record = await loadJob(env, id);
    const body = await readBody(request);
    if (!Array.isArray(body.lines) || body.lines.length === 0) {
      throw new SupplyError("invalid_return_qty", "a return names at least one line");
    }
    const byId = new Map(record.lines.map((line) => [line.id, line]));
    const entries: PrintReturnInput[] = body.lines.map((raw) => {
      const item = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const lineId = optionalText(item.lineId) ?? "";
      const line = byId.get(lineId);
      if (!line) throw new SupplyError("line_not_found", `${lineId} is not a line of ${record.code}`);
      const returnedMicros = parseMicros(item.returned ?? 0, line.unit, true);
      const damagedMicros = parseMicros(item.damaged ?? 0, line.unit, true);
      if (returnedMicros + damagedMicros === 0) {
        throw new SupplyError("invalid_return_qty", `${line.name} returns nothing`);
      }
      const unitPrice = line.unit === "kg" || line.unitPrice === null ? optionalPrice(item.unitPrice) : undefined;
      return { lineId, returnedMicros, damagedMicros, unitPrice };
    });
    await recordPrintReturns(env, session.actor, session.employeeId, record, entries);
    return respondWithJob(env, record.id);
  });
}

export function cancelPrintJob(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "dispatch_to_silk_shop" }, async (session) => {
    const record = await loadJob(env, id);
    const body = await readBody(request);
    const allocations = await listSupplierAllocations(env);
    const paid = allocations
      .filter(
        (line) =>
          line.state === "posted" && line.referenceType === "print_job" && line.referenceId === record.id,
      )
      .reduce((sum, line) => sum + line.allocatedAmount, 0);
    await cancelPrintJobRecord(env, session.actor, record, optionalText(body.reason), paid);
    return respondWithJob(env, record.id);
  });
}

export function togglePrintJobInvoiced(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "see_supplier_prices_and_payables" }, async (session) => {
    const record = await loadJob(env, id);
    const body = await readBody(request);
    if (typeof body.invoiced !== "boolean") throw new SupplyError("invalid_print_job_state", "invoiced is true or false");
    if (record.state === "cancel") throw new SupplyError("invalid_print_job_state", `${record.code} is cancelled`);
    await setPrintJobInvoiced(env, session.actor, record, body.invoiced);
    return respondWithJob(env, record.id);
  });
}
