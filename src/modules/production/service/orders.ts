import type { Env } from "../../platform/public.ts";
import { allocateCode } from "../../platform/public.ts";
import { listMaterials, readBomLines, readProducts, type CatalogMaterial, type CatalogProduct } from "../../catalog/public.ts";
import type { StockUnit } from "../../supply/public.ts";
import {
  allStepsDone,
  anyStepReported,
  parseQuantityMicros,
  productUnit,
  proratedRequirement,
  requiredMicros,
  unusedMicros,
  WORK_ORDER_ORIGINS,
  ProductionError,
  type WorkOrderOrigin,
} from "../model/production.ts";
import { planFor, producedMicrosOf, readSalesIndex, type SalesIndex } from "./board.ts";
import { assertIssueCovered, loadContext, postMovements, workOrderMovement, type ProductionContext } from "./context.ts";
import { lineLedgerStatements } from "./ledger.ts";
import { json, optionalText, readBody, withSession } from "./session.ts";
import { readWorkOrderRow } from "./store.ts";
import { workOrderView } from "./views.ts";

type MaterialPlan = { materialId: string; unit: StockUnit; quantityMicros: number };
type ReturnLine = { materialId: string; productId: string | null; unit: StockUnit; quantityMicros: number; lineId: string | null };

function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

function unitOf(material: CatalogMaterial | undefined): StockUnit {
  return material?.unit ?? "kg";
}

export async function viewOf(env: Env, context: ProductionContext, sales: SalesIndex) {
  const order = context.order;
  const salesOrder = order.salesOrderId === null ? null : (sales.byOrderId.get(order.salesOrderId) ?? null);
  const rework = order.reworkOfId === null ? null : await readWorkOrderRow(env, order.reworkOfId);
  return workOrderView(context, {
    salesOrderCode: salesOrder?.code ?? null,
    customerName: salesOrder?.customer.name ?? null,
    reworkOfCode: rework?.code ?? null,
  });
}

async function catalogMap(env: Env): Promise<Map<string, CatalogMaterial>> {
  return new Map((await listMaterials(env)).map((material) => [material.id, material]));
}

async function planLines(
  env: Env,
  productId: string,
  orderedMicros: number,
  catalog: Map<string, CatalogMaterial>,
): Promise<MaterialPlan[]> {
  const lines = (await readBomLines(env, [productId])).get(productId) ?? [];
  return lines.map((line) => ({
    materialId: line.materialId,
    unit: unitOf(catalog.get(line.materialId)),
    quantityMicros: requiredMicros(line.quantityMicros, orderedMicros),
  }));
}

type Creation = {
  origin: WorkOrderOrigin;
  product: CatalogProduct;
  route: string | null;
  salesOrderId: string | null;
  salesOrderLineId: string | null;
  quantityMicros: number;
};

async function creationOf(
  env: Env,
  body: Record<string, unknown>,
  sales: SalesIndex | null,
): Promise<Creation> {
  if (!member(WORK_ORDER_ORIGINS, body.origin)) {
    throw new ProductionError("invalid_origin", "origin is sales or stock");
  }
  if (body.origin === "sales") {
    const lineId = optionalText(body.salesOrderLineId);
    if (lineId === null) throw new ProductionError("line_not_found", "a sales work order names its sales line");
    const found = sales?.byLineId.get(lineId);
    if (found === undefined) throw new ProductionError("line_not_found", `${lineId} names no sales line`);
    if (found.order.state !== "sale") {
      throw new ProductionError("order_not_found", `${found.order.code} is not a confirmed order`);
    }
    const product = (await readProducts(env, [found.line.productId])).get(found.line.productId);
    if (product === undefined) {
      throw new ProductionError("product_not_found", `${found.line.productId} names no product`);
    }
    const unit = productUnit(product.productGroup);
    return {
      origin: "sales",
      product,
      route: found.line.route,
      salesOrderId: found.order.id,
      salesOrderLineId: lineId,
      quantityMicros:
        body.quantity === undefined || body.quantity === null
          ? found.line.quantityMicros
          : parseQuantityMicros(body.quantity, unit),
    };
  }
  const productId = optionalText(body.productId);
  if (productId === null) throw new ProductionError("product_not_found", "a stock work order names its product");
  const product = (await readProducts(env, [productId])).get(productId);
  if (product === undefined) throw new ProductionError("product_not_found", `${productId} names no product`);
  if (product.productGroup !== "tui_ngcs") {
    throw new ProductionError("product_not_saleable", "a stock work order runs a tui_ngcs product");
  }
  return {
    origin: "stock",
    product,
    route: null,
    salesOrderId: null,
    salesOrderLineId: null,
    quantityMicros: parseQuantityMicros(body.quantity, productUnit(product.productGroup)),
  };
}

export function getWorkOrder(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const context = await loadContext(env, id);
    return json({ order: await viewOf(env, context, await readSalesIndex(env)) }, 200);
  });
}

export function createWorkOrder(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true, action: "create_work_order" }, async (session) => {
    const body = await readBody(request);
    const note = optionalText(body.note);
    const reworkOfId = optionalText(body.reworkOfId);
    if (reworkOfId !== null && note === null) {
      throw new ProductionError("missing_reason", "a rework order carries its reason in the note");
    }
    const sales = await readSalesIndex(env);
    const creation = await creationOf(env, body, sales);
    if (reworkOfId !== null) {
      const prior = await readWorkOrderRow(env, reworkOfId);
      if (prior === null) {
        throw new ProductionError("work_order_not_found", `${reworkOfId} names no prior work order`);
      }
      if (prior.state !== "done") {
        throw new ProductionError("invalid_work_order_state", "a rework order follows a done work order");
      }
      if (prior.salesOrderLineId !== creation.salesOrderLineId) {
        throw new ProductionError("invalid_work_order_state", "a rework order runs on the prior sales line");
      }
    }
    if (!creation.product.hasBom) {
      throw new ProductionError("product_not_saleable", `${creation.product.name} carries no active BOM`);
    }
    const catalog = await catalogMap(env);
    const steps = planFor(creation.product, creation.origin, creation.route);
    const plans = await planLines(env, creation.product.id, creation.quantityMicros, catalog);
    if (plans.length === 0) {
      throw new ProductionError("product_not_saleable", `${creation.product.name} carries no material line`);
    }
    const id = crypto.randomUUID();
    const now = new Date();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "SX" },
      requestId: `work-order:${id}`,
      at: now,
    });
    const seconds = Math.floor(now.getTime() / 1000);
    const ledger = await lineLedgerStatements(
      env,
      { salesOrderLineId: creation.salesOrderLineId },
      { kind: "open" },
      seconds,
    );
    await env.DB.batch([
      env.DB.prepare(
        "insert into work_order (id, code, origin, sales_order_id, sales_order_line_id, product_id, product_name, " +
          "product_group, print_type, route, quantity_micros, state, note, rework_of_id, created_by, created_at, updated_at) " +
          "values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)",
      ).bind(
        id,
        allocated.code,
        creation.origin,
        creation.salesOrderId,
        creation.salesOrderLineId,
        creation.product.id,
        creation.product.name,
        creation.product.productGroup,
        creation.product.printType,
        creation.route,
        creation.quantityMicros,
        note,
        reworkOfId,
        session.employeeId,
        seconds,
        seconds,
      ),
      ...plans.map((plan) =>
        env.DB.prepare(
          "insert into work_order_material (id, work_order_id, material_id, product_id, unit, warehouse, quantity_micros, created_at) " +
            "values (?, ?, ?, null, ?, 'van_phat', ?, ?)",
        ).bind(crypto.randomUUID(), id, plan.materialId, plan.unit, plan.quantityMicros, seconds),
      ),
      ...steps.map((step, index) =>
        env.DB.prepare(
          "insert into work_order_step (id, work_order_id, step, sequence, state, good_micros, scrap_recorded, waste_warning) " +
            "values (?, ?, ?, ?, 'open', 0, 0, 0)",
        ).bind(crypto.randomUUID(), id, step, index + 1),
      ),
      ...ledger,
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), sales) }, 201);
  });
}

export function editWorkOrder(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "create_work_order" }, async () => {
    const context = await loadContext(env, id);
    if (context.order.state !== "draft") {
      throw new ProductionError("invalid_work_order_state", "only a draft work order edits its material quantities");
    }
    const body = await readBody(request);
    const catalog = context.catalogMaterials;
    const seconds = Math.floor(Date.now() / 1000);
    if (Array.isArray(body.lines)) {
      const parsed = body.lines.map((entry) => {
        const item = entry !== null && typeof entry === "object" ? (entry as Record<string, unknown>) : {};
        const materialId = optionalText(item.materialId);
        if (materialId === null) throw new ProductionError("invalid_material", "a material line names its material");
        const material = catalog.get(materialId);
        if (material === undefined) throw new ProductionError("invalid_material", `${materialId} names no material`);
        return {
          materialId,
          unit: unitOf(material),
          quantityMicros: parseQuantityMicros(item.quantity, unitOf(material)),
        };
      });
      await env.DB.prepare("delete from work_order_material where work_order_id = ?").bind(id).run();
      await env.DB.batch(
        parsed.map((line) =>
          env.DB.prepare(
            "insert into work_order_material (id, work_order_id, material_id, product_id, unit, warehouse, quantity_micros, created_at) " +
              "values (?, ?, ?, null, ?, 'van_phat', ?, ?)",
          ).bind(crypto.randomUUID(), id, line.materialId, line.unit, line.quantityMicros, seconds),
        ),
      );
    }
    if (body.note !== undefined) {
      await env.DB.prepare("update work_order set note = ?, updated_at = ? where id = ?")
        .bind(optionalText(body.note), seconds, id)
        .run();
    }
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 200);
  });
}

export function approveWorkOrder(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "create_work_order" }, async (session) => {
    const context = await loadContext(env, id);
    if (context.order.state !== "draft") {
      throw new ProductionError("invalid_work_order_state", "only a draft work order is approved");
    }
    await assertIssueCovered(
      env,
      context.materials.map((line) => ({
        materialId: line.materialId,
        productId: line.productId,
        warehouse: "van_phat" as const,
        unit: line.unit as StockUnit,
        quantityMicros: -line.quantityMicros,
      })),
      "insufficient_raw_material",
    );
    const now = new Date();
    const seconds = Math.floor(now.getTime() / 1000);
    await postMovements(
      env,
      session.employeeId,
      context.materials.map((line) =>
        workOrderMovement({
          move: "issue",
          materialId: line.materialId,
          productId: line.productId,
          warehouse: "van_phat",
          unit: line.unit as StockUnit,
          quantityMicros: -line.quantityMicros,
          workOrderId: id,
          lineId: line.id,
        }),
      ),
      now,
    );
    await env.DB.batch([
      ...context.materials.map((line) =>
        env.DB.prepare(
          "insert into work_order_issue (id, work_order_id, kind, material_id, product_id, unit, quantity_micros, note, created_by, created_at) " +
            "values (?, ?, 'issue', ?, ?, ?, ?, null, ?, ?)",
        ).bind(
          crypto.randomUUID(),
          id,
          line.materialId,
          line.productId,
          line.unit,
          line.quantityMicros,
          session.employeeId,
          seconds,
        ),
      ),
      env.DB.prepare("update work_order set state = 'ready', approved_at = ?, updated_at = ? where id = ?").bind(
        seconds,
        seconds,
        id,
      ),
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 200);
  });
}

export function issueMaterial(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "create_work_order" }, async (session) => {
    const context = await loadContext(env, id);
    if (context.order.state !== "ready" && context.order.state !== "in_progress") {
      throw new ProductionError("invalid_work_order_state", "a supplementary issue posts on a ready or running order");
    }
    const body = await readBody(request);
    const materialId = optionalText(body.materialId);
    if (materialId === null) throw new ProductionError("invalid_material", "a supplementary issue names its material");
    const material = context.catalogMaterials.get(materialId);
    if (material === undefined || !material.active) {
      throw new ProductionError("invalid_material", `${materialId} names no active material`);
    }
    const unit = unitOf(material);
    const quantityMicros = parseQuantityMicros(body.quantity, unit);
    const productId = optionalText(body.productId);
    const now = new Date();
    await assertIssueCovered(
      env,
      [{ materialId, productId, warehouse: "van_phat", unit, quantityMicros: -quantityMicros }],
      "negative_stock",
    );
    await postMovements(
      env,
      session.employeeId,
      [
        workOrderMovement({
          move: "issue",
          materialId,
          productId,
          warehouse: "van_phat",
          unit,
          quantityMicros: -quantityMicros,
          workOrderId: id,
          lineId: null,
        }),
      ],
      now,
    );
    await env.DB.prepare(
      "insert into work_order_issue (id, work_order_id, kind, material_id, product_id, unit, quantity_micros, note, created_by, created_at) " +
        "values (?, ?, 'issue', ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        crypto.randomUUID(),
        id,
        materialId,
        productId,
        unit,
        quantityMicros,
        optionalText(body.note),
        session.employeeId,
        Math.floor(now.getTime() / 1000),
      )
      .run();
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 201);
  });
}

function returnLines(context: ProductionContext, produced: number): ReturnLine[] {
  const planByMaterial = new Map(context.materials.map((line) => [line.materialId, line]));
  const issued = new Map<string, number>();
  for (const issue of context.issues) {
    issued.set(issue.materialId, (issued.get(issue.materialId) ?? 0) + issue.quantityMicros);
  }
  const lines: ReturnLine[] = [];
  for (const [materialId, net] of issued) {
    const line = planByMaterial.get(materialId);
    const required =
      line === undefined
        ? 0
        : proratedRequirement(line.quantityMicros, produced, context.order.quantityMicros);
    const unused = unusedMicros(net, required);
    if (unused <= 0) continue;
    lines.push({
      materialId,
      productId: line?.productId ?? null,
      unit: unitOf(context.catalogMaterials.get(materialId)),
      quantityMicros: unused,
      lineId: line?.id ?? null,
    });
  }
  return lines;
}

function movementOf(context: ProductionContext, line: ReturnLine): ReturnType<typeof workOrderMovement> {
  return workOrderMovement({
    move: "issue_return",
    materialId: line.materialId,
    productId: line.productId,
    warehouse: "van_phat",
    unit: line.unit,
    quantityMicros: line.quantityMicros,
    workOrderId: context.order.id,
    lineId: line.lineId,
  });
}

function returnStatement(env: Env, id: string, line: ReturnLine, createdBy: string, seconds: number) {
  return env.DB.prepare(
    "insert into work_order_issue (id, work_order_id, kind, material_id, product_id, unit, quantity_micros, note, created_by, created_at) " +
      "values (?, ?, 'issue_return', ?, ?, ?, ?, null, ?, ?)",
  ).bind(
    crypto.randomUUID(),
    id,
    line.materialId,
    line.productId,
    line.unit,
    -line.quantityMicros,
    createdBy,
    seconds,
  );
}

export function closeWorkOrder(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "create_work_order" }, async (session) => {
    const context = await loadContext(env, id);
    if (context.order.state !== "ready" && context.order.state !== "in_progress") {
      throw new ProductionError("invalid_work_order_state", "only a running work order closes");
    }
    if (!allStepsDone(context.steps)) {
      throw new ProductionError("invalid_work_order_state", "every step reports before the work order closes");
    }
    const produced = producedMicrosOf(context.order, context.steps);
    const returns = returnLines(context, produced);
    const now = new Date();
    const seconds = Math.floor(now.getTime() / 1000);
    const ledger = await lineLedgerStatements(env, context.order, { kind: "close" }, seconds);
    await postMovements(
      env,
      session.employeeId,
      returns.map((line) => movementOf(context, line)),
      now,
    );
    await env.DB.batch([
      ...returns.map((line) => returnStatement(env, id, line, session.employeeId, seconds)),
      env.DB.prepare("update work_order set state = 'done', done_at = ?, updated_at = ? where id = ?").bind(
        seconds,
        seconds,
        id,
      ),
      ...ledger,
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 200);
  });
}

export function cancelWorkOrder(env: Env, request: Request, id: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "cancel_draft_work_order" }, async (session) => {
    const context = await loadContext(env, id);
    const readyWithoutOutput = context.order.state === "ready" && !anyStepReported(context.steps);
    if (context.order.state !== "draft" && !readyWithoutOutput) {
      throw new ProductionError(
        "work_order_has_output",
        "a work order cancels in draft, or in ready before any step reports output",
      );
    }
    const returns = context.order.state === "draft" ? [] : returnLines(context, 0);
    const now = new Date();
    const seconds = Math.floor(now.getTime() / 1000);
    const ledger = await lineLedgerStatements(env, context.order, { kind: "close" }, seconds);
    await postMovements(
      env,
      session.employeeId,
      returns.map((line) => movementOf(context, line)),
      now,
    );
    await env.DB.batch([
      ...returns.map((line) => returnStatement(env, id, line, session.employeeId, seconds)),
      env.DB.prepare("update work_order set state = 'cancel', updated_at = ? where id = ?").bind(seconds, id),
      ...ledger,
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 200);
  });
}

