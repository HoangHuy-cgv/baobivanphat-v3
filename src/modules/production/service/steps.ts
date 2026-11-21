import type { Env } from "../../platform/public.ts";
import { listMaterials } from "../../catalog/public.ts";
import { gate2Refusal } from "../../sales/public.ts";
import type { StockUnit } from "../../supply/public.ts";
import {
  isAccessoryStep,
  parseQuantityMicros,
  productUnit,
  SCRAP_KINDS,
  theoreticalBagsMicros,
  wasteWarning,
  type ScrapKind,
} from "../model/production.ts";
import { loadContext, postMovements, workOrderMovement } from "./context.ts";
import { lineLedgerStatements } from "./ledger.ts";
import { viewOf } from "./orders.ts";
import { readSalesIndex } from "./board.ts";
import { json, optionalText, readBody, withSession } from "./session.ts";
import { ProductionError } from "../model/production.ts";

function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

type ScrapInput = { kind: ScrapKind; quantityMicros: number };

function parseScrap(raw: unknown): ScrapInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new ProductionError("missing_scrap_weigh", "a step closes only after its scrap weigh is recorded");
  }
  const seen = new Set<string>();
  return raw.map((entry) => {
    const item = entry !== null && typeof entry === "object" ? (entry as Record<string, unknown>) : {};
    if (!member(SCRAP_KINDS, item.kind)) {
      throw new ProductionError("invalid_quantity", "a scrap weigh carries one scrap kind");
    }
    if (seen.has(item.kind)) {
      throw new ProductionError("invalid_quantity", "a scrap kind is weighed once per step");
    }
    seen.add(item.kind);
    return { kind: item.kind, quantityMicros: parseQuantityMicros(item.quantity, "kg", true) };
  });
}

async function scrapMaterialFor(env: Env, kind: ScrapKind): Promise<string> {
  const materials = await listMaterials(env);
  const found = materials.find(
    (material) => material.active && material.group === "scrap" && material.kind === kind && material.unit === "kg",
  );
  if (found === undefined) {
    throw new ProductionError("scrap_item_missing", `no active scrap material is catalogued for ${kind}`);
  }
  return found.id;
}

function terminalStepOf(group: string): "cut" | "laminate" | null {
  if (group === "laminated_roll") return "laminate";
  if (group === "laminated_pouch" || group === "tui_ngcs") return "cut";
  return null;
}

export function reportStep(env: Env, request: Request, id: string, stepId: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "report_work_step" }, async (session) => {
    const context = await loadContext(env, id);
    if (context.order.state !== "ready" && context.order.state !== "in_progress") {
      throw new ProductionError("invalid_work_order_state", "a step reports on a ready or running work order");
    }
    const step = context.steps.find((entry) => entry.id === stepId);
    if (step === undefined) throw new ProductionError("invalid_step", `${stepId} names no step`);
    if (step.state === "done") {
      throw new ProductionError("invalid_work_order_state", "a reported step is corrected, not reported again");
    }
    const sales = await readSalesIndex(env);
    if (isAccessoryStep(step.step) && context.order.salesOrderId !== null) {
      const salesOrder = sales.byOrderId.get(context.order.salesOrderId);
      if (
        salesOrder !== undefined &&
        gate2Refusal(salesOrder.paymentMode, salesOrder.orderReceivable) === "gate2_receivable_unpaid"
      ) {
        throw new ProductionError(
          "gate2_receivable_unpaid",
          "an accessory step waits until the order carries no receivable",
        );
      }
    }
    const body = await readBody(request);
    const unit = productUnit(context.order.productGroup);
    const goodMicros = parseQuantityMicros(body.goodQuantity, unit, true);
    const scrap = parseScrap(body.scrap);
    const machine = optionalText(body.machine);
    const terminal = terminalStepOf(context.order.productGroup);
    let warning = false;
    if (step.step === terminal && step.step === "cut" && context.product?.spec.cutPitchMm) {
      const filmMeterMicros = context.materials
        .filter((line) => line.unit === "meter")
        .reduce((total, line) => {
          const net = context.issues
            .filter((issue) => issue.materialId === line.materialId)
            .reduce((sum, issue) => sum + issue.quantityMicros, 0);
          return total + Math.max(0, net);
        }, 0);
      warning = wasteWarning(theoreticalBagsMicros(filmMeterMicros, context.product.spec.cutPitchMm), goodMicros);
    }
    const now = new Date();
    const seconds = Math.floor(now.getTime() / 1000);
    const scrapRows: { kind: ScrapKind; quantityMicros: number; materialId: string | null }[] = [];
    for (const entry of scrap) {
      const materialId = entry.quantityMicros > 0 ? await scrapMaterialFor(env, entry.kind) : null;
      scrapRows.push({ ...entry, materialId });
    }
    if (goodMicros > 0 && step.step === terminal) {
      await postMovements(
        env,
        session.employeeId,
        [
          workOrderMovement({
            move: "production_in",
            materialId: null,
            productId: context.order.productId,
            warehouse: "van_phat",
            unit: unit as StockUnit,
            quantityMicros: goodMicros,
            workOrderId: id,
            lineId: step.id,
          }),
        ],
        now,
      );
    }
    await postMovements(
      env,
      session.employeeId,
      scrapRows
        .filter((row): row is { kind: ScrapKind; quantityMicros: number; materialId: string } => row.materialId !== null)
        .map((row) =>
          workOrderMovement({
            move: "scrap_in",
            materialId: row.materialId,
            productId: null,
            warehouse: "van_phat",
            unit: "kg",
            quantityMicros: row.quantityMicros,
            workOrderId: id,
            lineId: step.id,
          }),
        ),
      now,
    );
    const outputDelta = step.step === terminal ? goodMicros - step.goodMicros : 0;
    const ledger =
      outputDelta === 0
        ? []
        : await lineLedgerStatements(env, context.order, { kind: "output", deltaMicros: outputDelta }, seconds);
    await env.DB.batch([
      ...scrapRows.map((row) =>
        env.DB.prepare(
          "insert into work_order_step_scrap (id, step_id, kind, quantity_micros) values (?, ?, ?, ?)",
        ).bind(crypto.randomUUID(), step.id, row.kind, row.quantityMicros),
      ),
      env.DB.prepare(
        "update work_order_step set state = 'done', good_micros = ?, scrap_recorded = 1, waste_warning = ?, machine = ?, " +
          "reported_by = ?, reported_at = ? where id = ?",
      ).bind(goodMicros, warning ? 1 : 0, machine, session.employeeId, seconds, step.id),
      env.DB.prepare(
        "update work_order set state = 'in_progress', updated_at = ? where id = ? and state = 'ready'",
      ).bind(seconds, id),
      ...ledger,
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), sales) }, 200);
  });
}

export function correctStep(env: Env, request: Request, id: string, stepId: string): Promise<Response> {
  return withSession(env, request, { screen: true, action: "correct_step_report" }, async (session) => {
    const context = await loadContext(env, id);
    const step = context.steps.find((entry) => entry.id === stepId);
    if (step === undefined) throw new ProductionError("invalid_step", `${stepId} names no step`);
    if (step.state !== "done") {
      throw new ProductionError("invalid_work_order_state", "only a reported step is corrected");
    }
    const body = await readBody(request);
    const unit = productUnit(context.order.productGroup);
    const goodMicros = parseQuantityMicros(body.goodQuantity, unit, true);
    if (goodMicros > step.goodMicros) {
      throw new ProductionError("invalid_quantity", "a correction never raises the reported output");
    }
    const terminal = terminalStepOf(context.order.productGroup);
    const delta = goodMicros - step.goodMicros;
    if (step.step === terminal && delta !== 0) {
      await postMovements(
        env,
        session.employeeId,
        [
          workOrderMovement({
            move: "production_in",
            materialId: null,
            productId: context.order.productId,
            warehouse: "van_phat",
            unit: unit as StockUnit,
            quantityMicros: delta,
            workOrderId: id,
            lineId: step.id,
          }),
        ],
        new Date(),
      );
    }
    const seconds = Math.floor(Date.now() / 1000);
    const ledger =
      delta === 0
        ? []
        : await lineLedgerStatements(env, context.order, { kind: "output", deltaMicros: delta }, seconds);
    await env.DB.batch([
      env.DB.prepare("update work_order_step set good_micros = ? where id = ?").bind(goodMicros, step.id),
      ...ledger,
    ]);
    return json({ order: await viewOf(env, await loadContext(env, id), await readSalesIndex(env)) }, 200);
  });
}
