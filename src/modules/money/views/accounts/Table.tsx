import { CatalogTable, ExportCsvButton, Pagination, SmartDate, formatTableMoney, useTablePage, type CsvColumn } from "../../../platform/public.ts";
import type { AccountBalance, FinancialAccount, LedgerRow, TransferView } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, ledgerSubject } from "../labels.ts";

type AccountTxn = {
  id: string;
  rawDate: string;
  subject: string;
  category: string;
  inAmount: string | null;
  outAmount: string | null;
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
      inAmount: v.kind === "receive" ? formatTableMoney(v.amount) : null,
      outAmount: v.kind === "pay" ? formatTableMoney(v.amount) : null,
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
      inAmount: isIncoming ? formatTableMoney(t.amount) : null,
      outAmount: isIncoming ? null : formatTableMoney(t.amount),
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
  const exportRows = accounts
    .flatMap((item) => {
      const rows: Array<{
        account: FinancialAccount;
        date: string;
        subject: string;
        category: string;
        inbound: number | null;
        outbound: number | null;
      }> = [];
      for (const voucher of vouchers) {
        if (voucher.account !== item.account) continue;
        rows.push({
          account: item.account,
          date: voucher.createdAt.slice(0, 10),
          subject: ledgerSubject(voucher) || "—",
          category: categoryLabel(voucher.category, voucher.kind),
          inbound: voucher.kind === "receive" ? voucher.amount : null,
          outbound: voucher.kind === "pay" ? voucher.amount : null,
        });
      }
      for (const transfer of transfers) {
        if (transfer.toAccount !== item.account && transfer.fromAccount !== item.account) continue;
        const incoming = transfer.toAccount === item.account;
        rows.push({
          account: item.account,
          date: transfer.createdAt.slice(0, 10),
          subject: incoming
            ? `Chuyển từ ${accountLabel(transfer.fromAccount)}`
            : `Chuyển tới ${accountLabel(transfer.toAccount)}`,
          category: labelFor("action", "transfer_voucher"),
          inbound: incoming ? transfer.amount : null,
          outbound: incoming ? null : transfer.amount,
        });
      }
      return rows;
    })
    .sort((left, right) => right.date.localeCompare(left.date));
  return (
    <section className="catalog-section money-sheet" data-testid="money-accounts">
      <ExportCsvButton
        testId="export-accounts-csv"
        filename="tai-khoan.csv"
        rows={exportRows}
        columns={
          [
            { header: labelFor("field", "account"), value: (row) => accountLabel(row.account) },
            { header: labelFor("field", "date"), value: (row) => row.date },
            { header: "Nội dung", value: (row) => row.subject },
            { header: labelFor("field", "cash_category"), value: (row) => row.category },
            { header: labelFor("cash_kind", "receive"), value: (row) => row.inbound },
            { header: labelFor("cash_kind", "pay"), value: (row) => row.outbound },
          ] satisfies CsvColumn<(typeof exportRows)[number]>[]
        }
      />
      <CatalogTable
        testId="money-accounts-table"
        wrapRef={page.wrapRef}
        wrapClassName={openAccount !== null ? "catalog-table-wrap--expanded" : undefined}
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
            <col style={{ width: "40%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
          </colgroup>
        }
      >
        {visible.flatMap((item) => {
          const open = item.account === openAccount;
          const account = accountLabel(item.account);
          const txns = txnsForAccount(item.account, vouchers, transfers);
          const inText = formatTableMoney(item.inTotal);
          const outText = formatTableMoney(item.outTotal);
          const balanceText = formatTableMoney(item.balance);
          const parentRow = (
            <tr
              key={item.account}
              className="catalog-table__row"
              data-account={item.account}
              data-testid="money-account-row"
              aria-expanded={open}
              onClick={() => onToggle(open ? null : item.account)}
            >
              <td className="cell-primary" title={account}>
                <span className="tree-caret" aria-hidden="true">
                  {open ? "▾" : "▸"}
                </span>
                {account}
              </td>
              <td><span className="cell-muted">{`${txns.length} giao dịch`}</span></td>
              <td className="num">
                {inText !== null ? (
                  <span className="tone-primary">{inText}</span>
                ) : (
                  <span className="cell-faint">—</span>
                )}
              </td>
              <td className="num">
                {outText !== null ? (
                  <span className="tone-danger">{outText}</span>
                ) : (
                  <span className="cell-faint">—</span>
                )}
              </td>
              <td className="num">
                {balanceText !== null ? (
                  <span className={item.balance >= 0 ? "tone-success" : "tone-danger"}>
                    {balanceText}
                  </span>
                ) : (
                  <span className="cell-faint">—</span>
                )}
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
              <td title={txn.subject}>
                <span className="child-branch" aria-hidden="true">
                  ↳
                </span>
                <span className="child-date"><SmartDate at={txn.rawDate} /></span>
                {txn.subject}
              </td>
              <td title={txn.category}>{txn.category}</td>
              <td className="num">
                {txn.inAmount === null ? (
                  <span className="cell-faint">—</span>
                ) : (
                  <span className="tone-primary">{txn.inAmount}</span>
                )}
              </td>
              <td className="num">
                {txn.outAmount === null ? (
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
