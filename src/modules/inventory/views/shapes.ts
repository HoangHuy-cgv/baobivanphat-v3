import { count, listOf, nullable, obj, oneOf, text } from "../../platform/public.ts";
import { STOCK_UNITS, type StockUnit, type StockWarehouse } from "../../supply/public.ts";
import {
  STOCK_GROUPS,
  STOCK_STATUSES,
  type InventoryPeriod,
  type StockGroup,
  type StockStatus,
} from "../model/inventory.ts";

export type StockBalanceRow = {
  id: string;
  warehouse: StockWarehouse;
  name: string;
  group: StockGroup;
  unit: StockUnit;
  openingQuantity: number;
  inQuantity: number;
  outQuantity: number;
  closingQuantity: number;
  incomingQuantity: number;
  unitPrice: number | null;
  closingValue: number | null;
  status: StockStatus;
  minStock: number | null;
};

export type StockBalanceView = {
  period: InventoryPeriod;
  from: string | null;
  to: string;
  rows: StockBalanceRow[];
};

export type StockCardRow = {
  createdAt: string;
  move:
    | "receipt"
    | "issue"
    | "issue_return"
    | "scrap_in"
    | "delivery"
    | "supplier_return"
    | "adjustment"
    | "production_in"
    | "print_writeoff";
  referenceCode: string;
  quantity: number;
  runningBalance: number;
};

export type StockCardView = {
  item: { id: string; name: string; unit: StockUnit; group: StockGroup };
  warehouse: StockWarehouse;
  from: string | null;
  to: string | null;
  rows: StockCardRow[];
};

export const STOCK_MOVES = [
  "receipt",
  "issue",
  "issue_return",
  "scrap_in",
  "delivery",
  "supplier_return",
  "adjustment",
  "production_in",
  "print_writeoff",
] as const;

const decodeRow = obj<StockBalanceRow>({
  id: text,
  warehouse: oneOf(["van_phat", "blowing_machine"] as const),
  name: text,
  group: oneOf(STOCK_GROUPS),
  unit: oneOf(STOCK_UNITS),
  openingQuantity: count,
  inQuantity: count,
  outQuantity: count,
  closingQuantity: count,
  incomingQuantity: count,
  unitPrice: nullable(count),
  closingValue: nullable(count),
  status: oneOf(STOCK_STATUSES),
  minStock: nullable(count),
});

export const decodeStockBalance = obj<StockBalanceView>({
  period: oneOf(["month", "week", "today", "all"] as const),
  from: nullable(text),
  to: text,
  rows: listOf(decodeRow),
});

export const decodeStockCard = obj<StockCardView>({
  item: obj({
    id: text,
    name: text,
    unit: oneOf(STOCK_UNITS),
    group: oneOf(STOCK_GROUPS),
  }),
  warehouse: oneOf(["van_phat", "blowing_machine"] as const),
  from: nullable(text),
  to: nullable(text),
  rows: listOf(
    obj<StockCardRow>({
      createdAt: text,
      move: oneOf(STOCK_MOVES),
      referenceCode: text,
      quantity: count,
      runningBalance: count,
    }),
  ),
});
