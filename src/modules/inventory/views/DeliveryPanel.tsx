import { useState } from "react";
import { useSearchParams } from "react-router";

import { labelFor } from "../../../labels/index.ts";
import {
  apiFetch,
  CatalogTable,
  Drawer,
  ExportCsvButton,
  formatGroupedInput,
  InlineField,
  Pagination,
  parseGroupedInput,
  PdfPreviewModal,
  SmartDate,
  tryReadJson,
  usePdfPreview,
  useTablePage,
  type CsvColumn,
} from "../../platform/public.ts";
import { deliveryNotePdfSpec } from "../../sales/public.ts";
import type {
  DeliveryBoard,
  DeliveryCandidate,
  DeliveryCandidateLine,
  DeliveryNoteLine,
  DeliveryNoteView,
} from "./shapes.ts";

export function deliveryErrorLabel(code: string): string {
  switch (code) {
    case "delivery_unpaid":
      return labelFor("error", "delivery_unpaid");
    case "silk_job_pending":
      return labelFor("error", "silk_job_pending");
    case "invalid_voucher_state":
      return labelFor("error", "invalid_voucher_state");
    case "invalid_quantity":
      return labelFor("error", "invalid_quantity");
    case "invalid_order_state":
      return labelFor("error", "invalid_order_state");
    case "invalid_order_type":
      return labelFor("error", "invalid_order_type");
    case "photo_required":
      return labelFor("error", "photo_required");
    case "missing_proof_photo":
      return labelFor("error", "missing_proof_photo");
    case "invalid_photo":
      return labelFor("error", "invalid_photo");
    case "photo_too_large":
      return labelFor("error", "photo_too_large");
    case "photo_upload_failed":
      return labelFor("error", "photo_upload_failed");
    case "offline":
      return labelFor("error", "offline");
    case "negative_stock":
      return labelFor("error", "negative_stock");
    case "no_permission":
      return labelFor("error", "no_permission");
    case "unauthorized":
      return labelFor("error", "unauthorized");
    case "order_not_found":
      return labelFor("error", "order_not_found");
    case "line_not_found":
      return labelFor("error", "line_not_found");
    case "line_missing_price":
      return labelFor("error", "line_missing_price");
    default:
      return labelFor("refusal", "unknown_error");
  }
}

function formatMoney(value: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

function quantities(values: readonly string[]): string {
  if (values.length === 1) return values[0] ?? "";
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 }).format(
    total,
  );
}

function quantitiesText(values: readonly string[]): string {
  if (values.length === 1) return formatGroupedInput(values[0] ?? "", true);
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 }).format(
    total,
  );
}

function lineProducts(lines: readonly DeliveryCandidateLine[]): string {
  return [...new Set(lines.map((line) => line.productName))].join(" · ");
}

function LockIcon() {
  return (
    <svg
      className="inventory-pill__icon"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

async function uploadPhoto(file: File): Promise<string> {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw new Error("offline");
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    let response: Response;
    try {
      response = await apiFetch("/api/inventory/uploads/delivery-photo", {
        method: "POST",
        headers: { "content-type": file.type },
        body: await file.arrayBuffer(),
      });
    } catch {
      if (attempt === 3) throw new Error("offline");
      continue;
    }
    const body = await tryReadJson<{ key?: string; error?: string }>(response);
    if (!response.ok || typeof body?.key !== "string") {
      throw new Error(body?.error ?? "photo_upload_failed");
    }
    return body.key;
  }
  throw new Error("offline");
}

export function DeliveryPanel({
  board,
  onChanged,
}: {
  board: DeliveryBoard;
  onChanged: () => Promise<void>;
}) {
  const [tab, setTab] = useState<"candidates" | "notes">("candidates");
  const [, setParams] = useSearchParams();
  const [draftOrderId, setDraftOrderId] = useState<string | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const candidate =
    board.candidates.find((entry) => entry.orderId === draftOrderId) ?? null;
  const note = board.notes.find((entry) => entry.id === noteId) ?? null;

  function selectTab(nextTab: "candidates" | "notes") {
    setTab(nextTab);
    setParams(
      (prev) => {
        if (!prev.has("page")) return prev;
        const next = new URLSearchParams(prev);
        next.delete("page");
        return next;
      },
      { replace: true },
    );
  }

  return (
    <>
      <div className="catalog-toolbar">
        <div
          className="tabs inventory-delivery__tabs"
          role="tablist"
          aria-label={labelFor("screen", "delivery")}
        >
          <button
            type="button"
            role="tab"
            className="tabs__tab"
            aria-selected={tab === "candidates"}
            data-testid="delivery-tab-candidates"
            onClick={() => selectTab("candidates")}
          >
            {labelFor("field", "delivery_candidates")}
          </button>
          <button
            type="button"
            role="tab"
            className="tabs__tab"
            aria-selected={tab === "notes"}
            data-testid="delivery-tab-notes"
            onClick={() => selectTab("notes")}
          >
            {labelFor("field", "delivery_notes")}
          </button>
        </div>
        <div className="catalog-toolbar__actions">
          {tab === "candidates" ? (
            <DeliveryCandidatesExport candidates={board.candidates} />
          ) : (
            <DeliveryNotesExport notes={board.notes} />
          )}
        </div>
      </div>
      {tab === "candidates" ? (
        <DeliveryCandidatesTable
          candidates={board.candidates}
          onSelect={setDraftOrderId}
        />
      ) : (
        <DeliveryNotesTable notes={board.notes} onSelect={setNoteId} />
      )}
      {candidate === null ? null : (
        <CandidateDrawer
          key={candidate.orderId}
          candidate={candidate}
          onClose={() => setDraftOrderId(null)}
          onSaved={async () => {
            await onChanged();
            selectTab("notes");
            setDraftOrderId(null);
          }}
        />
      )}
      {note === null ? null : (
        <NoteDrawer
          note={note}
          blocked={
            board.candidates.find((entry) => entry.orderCode === note.orderCode)
              ?.blocked ?? null
          }
          onClose={() => setNoteId(null)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}

export function DeliveryCandidatesExport({
  candidates,
}: {
  candidates: DeliveryCandidate[];
}) {
  return (
    <ExportCsvButton
      testId="export-delivery-candidates-csv"
      filename="giao-hang-ung-vien.csv"
      rows={candidates}
      columns={
        [
          {
            header: labelFor("field", "order_code"),
            value: (entry) => entry.orderCode,
          },
          {
            header: labelFor("entity", "customer"),
            value: (entry) => entry.customerName,
          },
          {
            header: labelFor("field", "payment_mode"),
            value: (entry) => labelFor("payment_mode", entry.paymentMode),
          },
          {
            header: labelFor("entity", "product"),
            value: (entry) => lineProducts(entry.lines),
          },
          {
            header: labelFor("field", "quantity"),
            value: (entry) =>
              quantities(entry.lines.map((line) => line.ordered)),
          },
          {
            header: labelFor("field", "produced_quantity"),
            value: (entry) =>
              quantities(entry.lines.map((line) => line.produced)),
          },
          {
            header: labelFor("field", "delivered_quantity"),
            value: (entry) =>
              quantities(entry.lines.map((line) => line.delivered)),
          },
          {
            header: labelFor("field", "deliverable_quantity"),
            value: (entry) =>
              quantities(entry.lines.map((line) => line.deliverable)),
          },
          {
            header: labelFor("field", "status"),
            value: (entry) =>
              entry.blocked === null
                ? labelFor("delivery_block", "ready")
                : labelFor("delivery_block", entry.blocked),
          },
        ] satisfies CsvColumn<DeliveryCandidate>[]
      }
    />
  );
}

export function DeliveryNotesExport({ notes }: { notes: DeliveryNoteView[] }) {
  return (
    <ExportCsvButton
      testId="export-delivery-notes-csv"
      filename="phieu-giao.csv"
      rows={notes}
      columns={
        [
          {
            header: labelFor("field", "delivery_code"),
            value: (entry) => entry.code,
          },
          {
            header: labelFor("field", "order_code"),
            value: (entry) => entry.orderCode,
          },
          {
            header: labelFor("field", "status"),
            value: (entry) => labelFor("delivery_state", entry.state),
          },
          {
            header: labelFor("field", "created_date"),
            value: (entry) => entry.createdAt.slice(0, 10),
          },
          {
            header: labelFor("field", "proof_photo"),
            value: (entry) => (entry.photoKey === null ? null : entry.photoKey),
          },
        ] satisfies CsvColumn<DeliveryNoteView>[]
      }
    />
  );
}

function DeliveryCandidatesTable({
  candidates,
  onSelect,
}: {
  candidates: DeliveryCandidate[];
  onSelect: (orderId: string) => void;
}) {
  const page = useTablePage(candidates.length, "delivery-candidates");
  const visible = candidates.slice(page.start, page.start + page.pageSize);

  return (
    <section className="catalog-section">
      <CatalogTable
        testId="delivery-candidates-table"
        wrapRef={page.wrapRef}
        padY={page.padY}
        total={candidates.length}
        colgroup={
          <colgroup>
            <col style={{ width: "13%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "24%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "19%" }} />
          </colgroup>
        }
        headers={[
          <th scope="col" key="order">
            {labelFor("field", "order_code")}
          </th>,
          <th scope="col" key="customer">
            {labelFor("entity", "customer")}
          </th>,
          <th scope="col" key="product">
            {labelFor("entity", "product")}
          </th>,
          <th
            scope="col"
            key="progress"
            className="num"
          >{`${labelFor("field", "delivered_quantity")} / SL`}</th>,
          <th scope="col" key="deliverable" className="num">
            {labelFor("field", "deliverable_quantity")}
          </th>,
          <th scope="col" key="blocked" className="center">
            {labelFor("field", "status")}
          </th>,
        ]}
      >
        {visible.map((entry) => {
          const products = lineProducts(entry.lines);
          const orderedText = quantitiesText(
            entry.lines.map((line) => line.ordered),
          );
          const producedText = quantitiesText(
            entry.lines.map((line) => line.produced),
          );
          const deliveredText = quantitiesText(
            entry.lines.map((line) => line.delivered),
          );
          const deliverableText = quantitiesText(
            entry.lines.map((line) => line.deliverable),
          );
          const statusLabel =
            entry.blocked === null
              ? labelFor("delivery_block", "ready")
              : labelFor("delivery_block", entry.blocked);
          return (
            <tr
              key={entry.orderId}
              className="catalog-table__row"
              data-testid={`delivery-candidate-${entry.orderId}`}
              data-blocked={entry.blocked ?? "ready"}
              onClick={() => onSelect(entry.orderId)}
            >
              <td className="delivery-order-cell">
                <span>{entry.orderCode}</span>
                {entry.paymentMode !== "prepaid" ? (
                  <span className="delivery-order-mode">
                    {labelFor("payment_mode", entry.paymentMode)}
                  </span>
                ) : null}
              </td>
              <td className="cell-primary" title={entry.customerName}>
                {entry.customerName}
              </td>
              <td title={products}>{products}</td>
              <td
                className="num"
                title={`Đặt: ${orderedText} · Đã SX: ${producedText} · Đã giao: ${deliveredText}`}
              >
                {`${deliveredText} / ${orderedText}`}
              </td>
              <td className="num">{deliverableText}</td>
              <td className="center">
                <span
                  className={`inventory-pill inventory-pill--${entry.blocked === null ? "success" : "danger"}`}
                  title={statusLabel}
                >
                  {entry.blocked === null ? null : <LockIcon />}
                  <span className="inventory-pill__text">{statusLabel}</span>
                </span>
              </td>
            </tr>
          );
        })}
      </CatalogTable>
      <Pagination
        safePage={page.safePage}
        pageCount={page.pageCount}
        pageItems={page.pageItems}
        onPageChange={page.setPage}
        testId="delivery-candidates-pagination"
      />
    </section>
  );
}

function DeliveryNotesTable({
  notes,
  onSelect,
}: {
  notes: DeliveryNoteView[];
  onSelect: (noteId: string) => void;
}) {
  const page = useTablePage(notes.length, "delivery-notes");
  const visible = notes.slice(page.start, page.start + page.pageSize);

  return (
    <section className="catalog-section">
      <CatalogTable
        testId="delivery-notes-table"
        wrapRef={page.wrapRef}
        padY={page.padY}
        total={notes.length}
        colgroup={
          <colgroup>
            <col style={{ width: "20%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "22%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "18%" }} />
          </colgroup>
        }
        headers={[
          <th scope="col" key="code">
            {labelFor("field", "delivery_code")}
          </th>,
          <th scope="col" key="order">
            {labelFor("field", "order_code")}
          </th>,
          <th scope="col" key="state">
            {labelFor("field", "status")}
          </th>,
          <th scope="col" key="created">
            {labelFor("field", "created_date")}
          </th>,
          <th scope="col" key="photo">
            {labelFor("field", "proof_photo")}
          </th>,
        ]}
      >
        {visible.map((entry) => (
          <tr
            key={entry.id}
            className="catalog-table__row"
            data-testid={`delivery-note-${entry.id}`}
            onClick={() => onSelect(entry.id)}
          >
            <td className="cell-primary">{entry.code}</td>
            <td>{entry.orderCode}</td>
            <td>{labelFor("delivery_state", entry.state)}</td>
            <td className="cell-muted">
              <SmartDate at={entry.createdAt} />
            </td>
            <td>
              {entry.photoKey === null ? (
                "—"
              ) : (
                <img
                  className="inventory-delivery__thumb"
                  src={
                    "/api/inventory/photos/" +
                    encodeURIComponent(entry.photoKey)
                  }
                  alt=""
                  title={labelFor("field", "proof_photo")}
                />
              )}
            </td>
          </tr>
        ))}
      </CatalogTable>
      <Pagination
        safePage={page.safePage}
        pageCount={page.pageCount}
        pageItems={page.pageItems}
        onPageChange={page.setPage}
        testId="delivery-notes-pagination"
      />
    </section>
  );
}

function CandidateDrawer({
  candidate,
  onClose,
  onSaved,
}: {
  candidate: DeliveryCandidate;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      candidate.lines.map((line) => [line.lineId, line.deliverable]),
    ),
  );
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setPending(true);
    setError(null);
    let photoKey: string | null = null;
    try {
      if (file !== null) photoKey = await uploadPhoto(file);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "photo_upload_failed",
      );
      setPending(false);
      return;
    }
    let response: Response;
    try {
      response = await apiFetch("/api/inventory/deliveries", {
        method: "POST",
        json: {
          salesOrderId: candidate.orderId,
          lines: candidate.lines.map((line) => ({
            lineId: line.lineId,
            quantity: amounts[line.lineId] ?? line.deliverable,
          })),
          photoKey,
        },
      });
    } catch {
      setError("offline");
      setPending(false);
      return;
    }
    const body = await tryReadJson<{ error?: string }>(response);
    setPending(false);
    if (!response.ok) {
      setError(body?.error ?? "unknown_error");
      return;
    }
    await onSaved();
  };

  const statusLabel =
    candidate.blocked === null
      ? labelFor("delivery_block", "ready")
      : labelFor("delivery_block", candidate.blocked);

  return (
    <Drawer
      isOpen
      title={candidate.orderCode}
      status={
        <span
          className={`inventory-pill inventory-pill--${candidate.blocked === null ? "success" : "danger"}`}
          title={statusLabel}
        >
          {candidate.blocked === null ? null : <LockIcon />}
          <span className="inventory-pill__text">{statusLabel}</span>
        </span>
      }
      onClose={onClose}
    >
      <div className="drawer-view" data-testid="delivery-draft-drawer">
        <div className="drawer-view__body">
          {error === null ? null : (
            <p
              className="strip strip--danger"
              role="alert"
              data-testid="delivery-error"
            >
              {deliveryErrorLabel(error)}
            </p>
          )}
          <dl className="property-list">
            <div className="property-item">
              <dt>{labelFor("entity", "customer")}</dt>
              <dd>{candidate.customerName}</dd>
            </div>
            <div className="property-item">
              <dt>{labelFor("field", "payment_mode")}</dt>
              <dd>{labelFor("payment_mode", candidate.paymentMode)}</dd>
            </div>
            <div className="property-item">
              <dt>{labelFor("field", "quantity")}</dt>
              <dd className="num">
                {quantitiesText(candidate.lines.map((line) => line.ordered))}
              </dd>
            </div>
            <div className="property-item">
              <dt>{labelFor("field", "produced_quantity")}</dt>
              <dd className="num">
                {quantitiesText(candidate.lines.map((line) => line.produced))}
              </dd>
            </div>
            <div className="property-item">
              <dt>{labelFor("field", "delivered_quantity")}</dt>
              <dd className="num">
                {quantitiesText(candidate.lines.map((line) => line.delivered))}
              </dd>
            </div>
            <div className="property-item">
              <dt>{labelFor("field", "deliverable_quantity")}</dt>
              <dd className="num">
                {quantitiesText(
                  candidate.lines.map((line) => line.deliverable),
                )}
              </dd>
            </div>
          </dl>
          {candidate.lines.map((line) => (
            <div className="inventory-delivery__line" key={line.lineId}>
              <span className="inventory-delivery__line-name">
                {line.productName}
              </span>
              <InlineField suffix={labelFor("unit", line.unit)}>
                <input
                  type="text"
                  className="inline-field__input num"
                  inputMode="decimal"
                  value={formatGroupedInput(amounts[line.lineId] ?? "", true)}
                  aria-label={labelFor("field", "deliverable_quantity")}
                  data-testid={`delivery-line-qty-${line.lineId}`}
                  onChange={(event) =>
                    setAmounts((current) => ({
                      ...current,
                      [line.lineId]: parseGroupedInput(
                        event.target.value,
                        true,
                      ),
                    }))
                  }
                />
              </InlineField>
            </div>
          ))}
          <label className="inventory-delivery__photo-pick">
            <span className="button button--secondary">
              {labelFor("action", "choose_photo")}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              data-testid="delivery-photo-input"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <span className="inventory-delivery__file-name">
              {file?.name ?? ""}
            </span>
          </label>
        </div>
        <div className="drawer-footer">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            {labelFor("action", "cancel")}
          </button>
          <button
            type="button"
            className="button button--primary"
            data-testid="delivery-save"
            disabled={pending}
            onClick={() => {
              void save();
            }}
          >
            {labelFor("action", "save_delivery_draft")}
          </button>
        </div>
      </div>
    </Drawer>
  );
}

function NoteDrawer({
  note,
  blocked,
  onClose,
  onChanged,
}: {
  note: DeliveryNoteView;
  blocked: DeliveryCandidate["blocked"];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pdfPreview = usePdfPreview();

  const mutate = async (action: "confirm" | "cancel"): Promise<boolean> => {
    setPending(true);
    setError(null);
    let response: Response;
    try {
      response = await apiFetch(
        `/api/inventory/deliveries/${note.id}/${action}`,
        {
          method: "POST",
        },
      );
    } catch {
      setError("offline");
      setPending(false);
      return false;
    }
    const body = await tryReadJson<{ error?: string }>(response);
    setPending(false);
    if (!response.ok) {
      setError(body?.error ?? "unknown_error");
      return false;
    }
    await onChanged();
    return true;
  };

  return (
    <>
      <Drawer
        isOpen
        title={note.code}
        status={
          <span className="inventory-pill inventory-pill--unit">
            {labelFor("delivery_state", note.state)}
          </span>
        }
        onPrint={() => {
          void pdfPreview.open(deliveryNotePdfSpec(note));
        }}
        onClose={onClose}
      >
        <div className="drawer-view" data-testid="delivery-note-drawer">
          <div className="drawer-view__body">
            {error === null ? null : (
              <p
                className="strip strip--danger"
                role="alert"
                data-testid="delivery-error"
              >
                {deliveryErrorLabel(error)}
              </p>
            )}
            <dl className="property-list">
              <div className="property-item">
                <dt>{labelFor("field", "order_code")}</dt>
                <dd>{note.orderCode}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("field", "status")}</dt>
                <dd>{labelFor("delivery_state", note.state)}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("field", "created_date")}</dt>
                <dd>
                  <SmartDate at={note.createdAt} />
                </dd>
              </div>
            </dl>
            <table className="catalog-table inventory-card-table">
              <thead>
                <tr>
                  <th scope="col">{labelFor("entity", "product")}</th>
                  <th scope="col" className="num">
                    {labelFor("field", "quantity")}
                  </th>
                  <th scope="col" className="num">
                    {labelFor("field", "unit_price")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {note.lines.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="catalog-table__empty">
                      {labelFor("empty", "list")}
                    </td>
                  </tr>
                ) : (
                  note.lines.map((line: DeliveryNoteLine, index) => (
                    <tr key={`${note.id}-${String(index)}`}>
                      <td>{line.productName}</td>
                      <td className="num">
                        {formatGroupedInput(String(line.quantity), true)}{" "}
                        {labelFor("unit", line.unit)}
                      </td>
                      <td className="num">{formatMoney(line.unitPrice)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {note.photoKey === null ? null : (
              <img
                className="inventory-delivery__photo"
                src={
                  "/api/inventory/photos/" + encodeURIComponent(note.photoKey)
                }
                alt={labelFor("field", "proof_photo")}
                data-testid="delivery-photo"
              />
            )}
            {note.state === "delivery_draft" && blocked !== null ? (
              <p
                className="inventory-delivery__lock-notice"
                data-testid="delivery-note-lock-notice"
              >
                <LockIcon />
                <span>{labelFor("delivery_block", blocked)}</span>
              </p>
            ) : null}
          </div>
          {note.state === "delivery_draft" ? (
            <div className="drawer-footer">
              <button
                type="button"
                className="button button--ghost"
                data-testid="delivery-cancel"
                disabled={pending}
                onClick={() => {
                  void mutate("cancel").then((done) => {
                    if (done) onClose();
                  });
                }}
              >
                {labelFor("action", "cancel_voucher")}
              </button>
              <button
                type="button"
                className="button button--primary"
                data-testid="delivery-confirm"
                disabled={pending}
                onClick={() => {
                  void mutate("confirm");
                }}
              >
                {labelFor("action", "desktop_delivery_confirm")}
              </button>
            </div>
          ) : null}
        </div>
      </Drawer>
      <PdfPreviewModal
        state={pdfPreview.state}
        onClose={pdfPreview.close}
        onDownload={pdfPreview.download}
        onPrint={pdfPreview.print}
      />
    </>
  );
}
