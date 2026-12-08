import type { Env } from "../../platform/public.ts";
import type { StockUnit } from "../../supply/public.ts";
import { proratedRequirement, unusedMicros } from "../model/production.ts";
import { producedMicrosOf } from "./board.ts";
import { workOrderMovement, type ProductionContext } from "./context.ts";
import { lineLedgerStatements } from "./ledger.ts";

type ReturnLine = {
  materialId: string;
  productId: string | null;
  unit: StockUnit;
  quantityMicros: number;
  lineId: string | null;
};

function unitOf(context: ProductionContext, materialId: string): StockUnit {
  return context.catalogMaterials.get(materialId)?.unit ?? "kg";
}

function returnLines(
  context: ProductionContext,
  produced: number,
): ReturnLine[] {
  const planByMaterial = new Map(
    context.materials.map((line) => [line.materialId, line]),
  );
  const issued = new Map<string, number>();
  for (const issue of context.issues) {
    issued.set(
      issue.materialId,
      (issued.get(issue.materialId) ?? 0) + issue.quantityMicros,
    );
  }
  const lines: ReturnLine[] = [];
  for (const [materialId, net] of issued) {
    const line = planByMaterial.get(materialId);
    const required =
      line === undefined
        ? 0
        : proratedRequirement(
            line.quantityMicros,
            produced,
            context.order.quantityMicros,
          );
    const unused = unusedMicros(net, required);
    if (unused <= 0) continue;
    lines.push({
      materialId,
      productId: line?.productId ?? null,
      unit: unitOf(context, materialId),
      quantityMicros: unused,
      lineId: line?.id ?? null,
    });
  }
  return lines;
}

function returnStatement(
  env: Env,
  id: string,
  line: ReturnLine,
  createdBy: string,
  seconds: number,
) {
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

export async function closeOrderPlan(
  env: Env,
  context: ProductionContext,
  input: {
    state: "done" | "cancel";
    producedMicros: number;
    createdBy: string;
    seconds: number;
  },
): Promise<{
  movements: ReturnType<typeof workOrderMovement>[];
  statements: D1PreparedStatement[];
}> {
  const returns = returnLines(context, input.producedMicros);
  const ledger = await lineLedgerStatements(
    env,
    context.order,
    { kind: "close" },
    input.seconds,
  );
  const movements = returns.map((line) =>
    workOrderMovement({
      move: "issue_return",
      materialId: line.materialId,
      productId: line.productId,
      warehouse: "van_phat",
      unit: line.unit,
      quantityMicros: line.quantityMicros,
      workOrderId: context.order.id,
      lineId: line.lineId,
    }),
  );
  const statements: D1PreparedStatement[] = [
    ...returns.map((line) =>
      returnStatement(
        env,
        context.order.id,
        line,
        input.createdBy,
        input.seconds,
      ),
    ),
  ];
  if (input.state === "done") {
    statements.push(
      env.DB.prepare(
        "update work_order set state = 'done', done_at = ?, updated_at = ? where id = ?",
      ).bind(input.seconds, input.seconds, context.order.id),
    );
  } else {
    statements.push(
      env.DB.prepare(
        "update work_order set state = 'cancel', updated_at = ? where id = ?",
      ).bind(input.seconds, context.order.id),
    );
  }
  statements.push(...ledger);
  return { movements, statements };
}

export function closeProducedMicros(context: ProductionContext): number {
  return producedMicrosOf(context.order, context.stages);
}
