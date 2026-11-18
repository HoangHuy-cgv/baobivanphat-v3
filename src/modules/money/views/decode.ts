import { count, flag, listOf, maybe, nullable, obj, oneOf, text } from "../../platform/public.ts";
import {
  ACCOUNTS,
  ACCOUNTING_UNITS,
  VOUCHER_CATEGORIES,
  VOUCHER_KINDS,
  VOUCHER_STATES,
  type BlowingLine,
  type BlowingMonth,
  type LedgerRow,
  type AccountBalance,
  type MoneyBoard,
  type MoneyRole,
  type PayableDocument,
  type PayablePartner,
  type ReceivableOrder,
  type ReceivablePartner,
  type TransferView,
} from "../../cash/public.ts";

export type PartyOption = {
  id: string;
  code: string;
  name: string;
  stands: readonly ("customer" | "supplier")[];
};

export type PersonOption = { id: string; name: string };

const POSTED = ["posted"] as const;
const PAYMENT_MODES = ["prepaid", "postpaid", "credit"] as const;

const decodeOrder = obj<ReceivableOrder>({
  id: text,
  code: text,
  createdAt: text,
  state: text,
  summary: text,
  invoiced: flag,
  delivered: flag,
  amountToCollect: count,
  paid: count,
  receivable: count,
});

const decodeReceivablePartner = obj<ReceivablePartner>({
  partnerId: text,
  code: text,
  name: text,
  role: oneOf(["customer", "supplier", "both"] as const),
  paymentMode: oneOf(PAYMENT_MODES),
  totalBilled: count,
  totalPaid: count,
  receivable: count,
  orders: listOf(decodeOrder),
});

const decodePayableDocument = obj<PayableDocument>({
  id: text,
  referenceType: oneOf(["purchase_order", "print_job"] as const),
  createdAt: text,
  summary: text,
  received: flag,
  invoiced: flag,
  amount: count,
  paid: count,
  payable: count,
});

const decodePayablePartner = obj<PayablePartner>({
  partnerId: text,
  code: text,
  name: text,
  supplierKind: oneOf(["material", "silk"] as const),
  paymentMode: oneOf(PAYMENT_MODES),
  totalBilled: count,
  totalPaid: count,
  payable: count,
  documents: listOf(decodePayableDocument),
});

const decodeAccountBalance = obj<AccountBalance>({
  account: oneOf(ACCOUNTS),
  inTotal: count,
  outTotal: count,
  balance: count,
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

const decodeTransfer = obj<TransferView>({
  id: text,
  code: text,
  fromAccount: oneOf(ACCOUNTS),
  toAccount: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  note: nullable(text),
  state: oneOf(["posted", "cancel"] as const),
  createdBy: text,
  createdAt: text,
});

export type DecodedBoard = MoneyBoard & { transfers: readonly TransferView[] };

const decodeMoneyBoard = obj<MoneyBoard & { transfers?: TransferView[] }>({
  receivables: obj({ total: count, partners: listOf(decodeReceivablePartner) }),
  payables: obj({ total: count, partners: listOf(decodePayablePartner) }),
  accounts: obj({ total: count, items: listOf(decodeAccountBalance) }),
  vouchers: listOf(decodeLedgerRow),
  transfers: maybe(listOf(decodeTransfer)),
  blowing: obj({
    fund: count,
    months: listOf(decodeBlowingMonth),
    rows: listOf(decodeBlowingLine),
  }),
});

export function decodeBoard(value: unknown): DecodedBoard {
  const parsed = decodeMoneyBoard(value);
  return {
    ...parsed,
    transfers: parsed.transfers ?? [],
  };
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
      transfers: readonly TransferView[];
      parties: readonly PartyOption[];
      people: readonly PersonOption[];
    };
