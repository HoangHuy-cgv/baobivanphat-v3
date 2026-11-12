import { count, flag, listOf, nullable, obj, oneOf, text } from "../../platform/public.ts";
import {
  ACCOUNTS,
  ACCOUNTING_UNITS,
  VOUCHER_CATEGORIES,
  VOUCHER_KINDS,
  VOUCHER_STATES,
  type BlowingLine,
  type BlowingMonth,
  type LedgerRow,
  type MoneyBoard,
  type MoneyRole,
  type ReceivableOrder,
  type ReceivablePartner,
} from "../../cash/public.ts";

export type PartyOption = {
  id: string;
  code: string;
  name: string;
  stands: readonly ("customer" | "supplier")[];
};

export type PersonOption = { id: string; name: string };

const POSTED = ["posted"] as const;

const decodeOrder = obj<ReceivableOrder>({
  id: text,
  code: text,
  createdAt: text,
  state: text,
  amountToCollect: count,
  paid: count,
  receivable: count,
});

const decodeReceivablePartner = obj<ReceivablePartner>({
  partnerId: text,
  code: text,
  name: text,
  role: oneOf(["customer", "supplier", "both"] as const),
  totalBilled: count,
  totalPaid: count,
  receivable: count,
  orders: listOf(decodeOrder),
});

const decodeLedgerRow = obj<LedgerRow>({
  id: text,
  code: text,
  kind: oneOf(VOUCHER_KINDS),
  category: oneOf(VOUCHER_CATEGORIES),
  partnerId: nullable(text),
  partnerName: nullable(text),
  employeeId: nullable(text),
  employeeName: nullable(text),
  account: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  allocatedAmount: count,
  unallocatedAmount: count,
  state: oneOf(VOUCHER_STATES),
  note: nullable(text),
  createdAt: text,
  createdBy: text,
});

const decodeBlowingMonth = obj<BlowingMonth>({
  month: text,
  revenue: count,
  expense: count,
  result: count,
});

const decodeBlowingLine = obj<BlowingLine>({
  id: text,
  code: text,
  kind: oneOf(VOUCHER_KINDS),
  category: oneOf(VOUCHER_CATEGORIES),
  account: oneOf(ACCOUNTS),
  unit: oneOf(["blowing_machine"] as const),
  amount: count,
  note: nullable(text),
  state: oneOf(POSTED),
  settlement: flag,
  createdAt: text,
  month: text,
});

const decodeMoneyBoard = obj<MoneyBoard>({
  receivables: obj({ total: count, partners: listOf(decodeReceivablePartner) }),
  vouchers: listOf(decodeLedgerRow),
  blowing: obj({
    fund: count,
    months: listOf(decodeBlowingMonth),
    rows: listOf(decodeBlowingLine),
  }),
});

export function decodeBoard(value: unknown): MoneyBoard {
  return decodeMoneyBoard(value);
}

const decodeCustomerMark = nullable(obj({ paymentMode: text, salespersonId: nullable(text) }));
const decodeSupplierMark = nullable(obj({ paymentMode: text, kind: text }));

const decodePartnerWire = obj({
  id: text,
  code: text,
  name: text,
  customer: decodeCustomerMark,
  supplier: decodeSupplierMark,
});

const decodePartnerBody = obj({ partners: listOf(decodePartnerWire) });

export function decodePartyList(value: unknown): readonly PartyOption[] {
  return decodePartnerBody(value).partners.map((partner) => {
    const stands: ("customer" | "supplier")[] = [];
    if (partner.customer !== null) stands.push("customer");
    if (partner.supplier !== null) stands.push("supplier");
    return { id: partner.id, code: partner.code, name: partner.name, stands };
  });
}

export type MoneyDesk =
  | { screen: "refused" }
  | {
      screen: "open";
      role: MoneyRole;
      board: MoneyBoard;
      parties: readonly PartyOption[];
      people: readonly PersonOption[];
    };
