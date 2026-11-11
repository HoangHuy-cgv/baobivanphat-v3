export const CASH_ACCOUNT_ORDER = ["sacom", "acb", "vietcom", "cash"] as const;
export type CashAccountCode = (typeof CASH_ACCOUNT_ORDER)[number];
