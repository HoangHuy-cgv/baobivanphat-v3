import type { CSSProperties } from "react";

import { Pagination, useTablePage } from "../../../platform/public.ts";
import type { AccountBalance, FinancialAccount, LedgerRow, TransferView } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, formatDong, formatMoneyDate, ledgerSubject } from "../labels.ts";

type AccountTxn = {
  id: string;
  date: string;
  rawDate: string;
  subject: string;
  category: string;
  inAmount: string;
  outAmount: string;
  voucherId: string | null;
};

function txnsForAccount(
  account: FinancialAccount,
  vouchers: readonly LedgerRow[],
  transfers: readonly TransferView[],
): AccountTxn[] {
  const result: AccountTxn[] = [];
  for (const v of vouchers) {
    if (v.account !== account) continue;
    result.push({
      id: v.id,
      date: formatMoneyDate(v.createdAt),
      rawDate: v.createdAt,
      subject: ledgerSubject(v) || "—",
      category: categoryLabel(v.category, v.kind),
      inAmount: v.kind === "receive" ? formatDong(v.amount) : "—",
      outAmount: v.kind === "pay" ? formatDong(v.amount) : "—",
      voucherId: v.id,
    });
  }
  for (const t of transfers) {
    if (t.toAccount !== account && t.fromAccount !== account) continue;
    const isIncoming = t.toAccount === account;
    result.push({
      id: t.id,
      date: formatMoneyDate(t.createdAt),
      rawDate: t.createdAt,
      subject: isIncoming
        ? `Chuyển từ ${accountLabel(t.fromAccount)}`
        : `Chuyển tới ${accountLabel(t.toAccount)}`,
      category: labelFor("action", "transfer_voucher"),
      inAmount: isIncoming ? formatDong(t.amount) : "—",
      outAmount: isIncoming ? "—" : formatDong(t.amount),
      voucherId: null,
    });
  }
  result.sort((a, b) => b.rawDate.localeCompare(a.rawDate));
  return result;
}

export function AccountsTable({
  accounts,
  vouchers,
  transfers,
  query,
  openAccount,
  onToggle,
  onOpenVoucher,
}: {
  accounts: readonly AccountBalance[];
  vouchers: readonly LedgerRow[];
  transfers: readonly TransferView[];
  query: string;
  openAccount: FinancialAccount | null;
  onToggle: (account: FinancialAccount | null) => void;
  onOpenVoucher: (voucherId: string) => void;
}) {
  const page = useTablePage(accounts.length, query);
  const visible = accounts.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="money-accounts">
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="money-accounts-table">
          <colgroup>
            <col style={{ width: "32%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>{labelFor("field", "account")}</th>
              <th>{labelFor("field", "cash_category")}</th>
              <th className="num">{labelFor("cash_kind", "receive")}</th>
              <th className="num">{labelFor("cash_kind", "pay")}</th>
              <th className="num">Số dư</th>
            </tr>
          </thead>
          <tbody>
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="catalog-table__empty">
                  Không có dữ liệu phù hợp
                </td>
              </tr>
            ) : (
              visible.flatMap((item) => {
                const open = item.account === openAccount;
                const txns = txnsForAccount(item.account, vouchers, transfers);
                const parentRow = (
                  <tr
                    key={item.account}
                    className="catalog-table__row"
                    data-account={item.account}
                    data-testid="money-account-row"
                    aria-expanded={open}
                    onClick={() => onToggle(open ? null : item.account)}
                  >
                    <td>
                      <span className="tree-caret" aria-hidden="true">
                        {open ? "▾" : "▸"}
                      </span>
                      {accountLabel(item.account)}
                    </td>
                    <td className="cell-muted">{`${txns.length} giao dịch`}</td>
                    <td className="num tone-primary">{formatDong(item.inTotal)}</td>
                    <td className="num tone-danger">{formatDong(item.outTotal)}</td>
                    <td className="num">
                      <span className={item.balance >= 0 ? "tone-success" : "tone-danger"}>
                        {formatDong(item.balance)}
                      </span>
                    </td>
                  </tr>
                );
                if (!open) return [parentRow];
                const childRows = txns.map((txn) => (
                  <tr
                    key={txn.id}
                    className="catalog-table__child"
                    data-detail="true"
                    data-testid="money-account-txn"
                    onClick={() => {
                      if (txn.voucherId !== null) onOpenVoucher(txn.voucherId);
                    }}
                    style={txn.voucherId !== null ? { cursor: "pointer" } : undefined}
                  >
                    <td>
                      <span className="child-branch" aria-hidden="true">
                        ↳
                      </span>
                      <span className="child-date">{txn.date}</span>
                      {txn.subject}
                    </td>
                    <td>{txn.category}</td>
                    <td className="num">
                      {txn.inAmount === "—" ? (
                        <span className="cell-faint">—</span>
                      ) : (
                        <span className="tone-primary">{txn.inAmount}</span>
                      )}
                    </td>
                    <td className="num">
                      {txn.outAmount === "—" ? (
                        <span className="cell-faint">—</span>
                      ) : (
                        <span className="tone-danger">{txn.outAmount}</span>
                      )}
                    </td>
                    <td className="num">
                      <span className="cell-faint">—</span>
                    </td>
                  </tr>
                ));
                return [parentRow, ...childRows];
              })
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        safePage={page.safePage}
        pageCount={page.pageCount}
        pageItems={page.pageItems}
        onPageChange={page.setPage}
        testId="money-accounts-pagination"
      />
    </section>
  );
}
