import { CatalogTable, Pagination, SmartDate, useTablePage } from "../../../platform/public.ts";
import type { AccountBalance, FinancialAccount, LedgerRow, TransferView } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, formatDong, ledgerSubject } from "../labels.ts";

type AccountTxn = {
  id: string;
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
      <CatalogTable
        testId="money-accounts-table"
        wrapRef={page.wrapRef}
        padY={page.padY}
        total={accounts.length}
        headers={[
          <th scope="col" key="account">{labelFor("field", "account")}</th>,
          <th scope="col" key="transaction-count">Số giao dịch</th>,
          <th scope="col" key="receive" className="num">{labelFor("cash_kind", "receive")}</th>,
          <th scope="col" key="pay" className="num">{labelFor("cash_kind", "pay")}</th>,
          <th scope="col" key="balance" className="num">Số dư</th>,
        ]}
        colgroup={
          <colgroup>
            <col style={{ width: "32%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
          </colgroup>
        }
      >
        {visible.flatMap((item) => {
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
                <span className="child-date"><SmartDate at={txn.rawDate} /></span>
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
        })}
      </CatalogTable>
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
