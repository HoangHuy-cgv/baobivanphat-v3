import { useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { Drawer } from "../../platform/public.ts";
import { formatMoney, formatNumber, parseFormattedNumber } from "./format.ts";
import { SilkJobSlip } from "./PrintSilkJobSlip.tsx";
import type { PrintJobView } from "./types.ts";

function jobTone(state: PrintJobView["state"]): "warning" | "success" | "danger" | "muted" | "primary" {
  switch (state) {
    case "job_draft":
      return "muted";
    case "sent":
      return "primary";
    case "partial":
      return "warning";
    case "closed":
      return "success";
    case "cancel":
      return "danger";
    default:
      return "muted";
  }
}

export function SilkJobViewDrawer({
  isOpen,
  job,
  onClose,
  onSendJob,
  onReturnJob,
  onCancelJob,
}: {
  isOpen: boolean;
  job: PrintJobView | null;
  onClose: () => void;
  onSendJob: (jobId: string) => Promise<void>;
  onReturnJob: (
    jobId: string,
    lines: Array<{ lineId: string; returned?: number; damaged?: number; unitPrice?: number | null }>,
  ) => Promise<void>;
  onCancelJob: (jobId: string) => Promise<void>;
}) {
  const [returning, setReturning] = useState(false);
  const [returnedQtys, setReturnedQtys] = useState<Record<string, string>>({});
  const [damagedQtys, setDamagedQtys] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen || !job) return null;

  const handleStartReturn = () => {
    const ret: Record<string, string> = {};
    const dmg: Record<string, string> = {};
    const prc: Record<string, string> = {};
    for (const line of job.lines) {
      ret[line.id] = String(line.outstanding);
      dmg[line.id] = "0";
      if (line.unitPrice !== null) prc[line.id] = String(line.unitPrice);
    }
    setReturnedQtys(ret);
    setDamagedQtys(dmg);
    setPrices(prc);
    setReturning(true);
  };

  const handleConfirmReturn = async () => {
    try {
      setPending(true);
      setErrorMsg("");

      const lines = job.lines.map((line) => {
        const ret = parseFormattedNumber(returnedQtys[line.id] ?? "0");
        const dmg = parseFormattedNumber(damagedQtys[line.id] ?? "0");
        const prcStr = prices[line.id];
        const prc = prcStr ? parseFormattedNumber(prcStr) : null;
        return {
          lineId: line.id,
          returned: ret,
          damaged: dmg,
          unitPrice: prc,
        };
      });

      await onReturnJob(job.id, lines);
      setReturning(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  const handleSend = async () => {
    try {
      setPending(true);
      setErrorMsg("");
      await onSendJob(job.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  const handleCancel = async () => {
    try {
      setPending(true);
      setErrorMsg("");
      await onCancelJob(job.id);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      title={job.supplier.name}
      status={
        <span
          className={`status-pill status-pill--${jobTone(job.state)}`}
          data-testid="silk-job-view-status"
        >
          {labelFor("print_job_state", job.state)}
        </span>
      }
      onPrint={() => window.print()}
      onClose={onClose}
    >
      <SilkJobSlip job={job} />
      <div className="purchase-drawer-body">
        <table className="purchase-drawer-lines-table">
          <thead>
            <tr>
              <th>{labelFor("entity", "product")}</th>
              <th className="num">{labelFor("print_job_state", "sent")}</th>
              <th className="num">{labelFor("receipt_state", "receipt_done")}</th>
              <th className="num">{labelFor("return_reason", "print_error")}</th>
              <th className="num">{labelFor("field", "unit_price")}</th>
              <th className="num">{labelFor("money", "line_amount")}</th>
            </tr>
          </thead>
          <tbody>
            {job.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.name}</td>
                <td className="num">{formatNumber(line.sent)}</td>
                <td className="num">{formatNumber(line.returned)}</td>
                <td className="num">{formatNumber(line.damaged)}</td>
                <td className="num">
                  {line.unitPrice !== null ? formatMoney(line.unitPrice) : "—"}
                </td>
                <td className="num">{formatMoney(line.lineAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="order-pay-sheet">
          <div />
          <div className="order-pay">
            <span className="order-pay__label order-pay__total">{labelFor("money", "goods_amount")}</span>
            <span className="num order-pay__total">{formatMoney(job.amount)}</span>

            <span className="order-pay__label">{labelFor("money", "paid_amount")}</span>
            <span className="num">{formatMoney(job.paid)}</span>

            <div className="order-pay__rule" />

            <span className="order-pay__label order-pay__total--payable">{labelFor("money", "payable")}</span>
            <span className="num order-pay__total--payable">
              {formatMoney(job.payable)}
            </span>
          </div>
        </div>

        {returning ? (
          <div className="purchase-inline-form">
            <table className="purchase-drawer-lines-table">
              <thead>
                <tr>
                  <th>{labelFor("entity", "product")}</th>
                  <th className="num">{labelFor("field", "returned_qty")}</th>
                  <th className="num">{labelFor("return_reason", "damaged")}</th>
                </tr>
              </thead>
              <tbody>
                {job.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.name}</td>
                    <td className="num purchase-cell--input-sm">
                      <input
                        type="text"
                        className="purchase-table-input"
                        value={returnedQtys[line.id] ?? ""}
                        onChange={(e) =>
                          setReturnedQtys((prev) => ({ ...prev, [line.id]: e.target.value }))
                        }
                        data-testid={`silk-return-input-${line.id}`}
                      />
                    </td>
                    <td className="num purchase-cell--input-sm">
                      <input
                        type="text"
                        className="purchase-table-input"
                        value={damagedQtys[line.id] ?? ""}
                        onChange={(e) =>
                          setDamagedQtys((prev) => ({ ...prev, [line.id]: e.target.value }))
                        }
                        data-testid={`silk-damaged-input-${line.id}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="purchase-btn-group">
              <button
                type="button"
                className="button button--primary"
                data-testid="silk-return-confirm-btn"
                onClick={handleConfirmReturn}
                disabled={pending}
              >
                Xác nhận nhận hàng
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setReturning(false)}
                disabled={pending}
              >
                {labelFor("action", "cancel")}
              </button>
            </div>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="status-pill status-pill--danger" role="alert">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {!returning && (job.actions.send || job.actions.return || job.actions.cancel) ? (
        <div className="drawer-footer">
          {job.actions.cancel ? (
            <button
              type="button"
              className="button button--danger"
              data-testid="silk-cancel-btn"
              onClick={handleCancel}
              disabled={pending}
            >
              {labelFor("action", "cancel_voucher")}
            </button>
          ) : null}

          <div className="drawer-footer__actions">
            {job.actions.send ? (
              <button
                type="button"
                className="button button--primary"
                data-testid="silk-send-btn"
                onClick={handleSend}
                disabled={pending}
              >
                Gửi in
              </button>
            ) : null}

            {job.actions.return ? (
              <button
                type="button"
                className="button button--primary"
                data-testid="silk-return-btn"
                onClick={handleStartReturn}
                disabled={pending}
              >
                Ghi nhận trả hàng
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}

