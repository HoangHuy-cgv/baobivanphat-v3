import { Form } from "react-router";

import { SmartDate } from "../../platform/public.ts";
import { withVat } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import type { QuotationView } from "../model/quotation.ts";
import { MediaThumb } from "./MediaThumb.tsx";
import { formatAmount } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  formatQuoteMaterial,
  formatQuotePouchSummary,
  formatQuoteSizeSummary,
  isCustomQuoteGroup,
  quoteQtyLabel,
} from "./quotation-frame.ts";

export type PriceInputRow = { unitPrice: string; moq: string };

function formatThousands(val: string | number): string {
  if (val === "" || val === undefined || val === null) return "";
  const digits = String(val).replace(/\D/g, "");
  if (digits === "") return "";
  const num = Number(digits);
  return isNaN(num) ? "" : num.toLocaleString("vi-VN");
}

export function parseThousands(val: string | number): number {
  if (val === "" || val === undefined || val === null) return 0;
  const cleaned = String(val).replace(/\./g, "").replace(/,/g, "");
  const num = Number(cleaned);
  return isNaN(num) ? 0 : num;
}

export function QuotationSpecCockpit({
  quote,
  hideLines = false,
}: {
  quote: QuotationView;
  hideLines?: boolean;
}) {
  const leadLine = quote.lines[0];
  const leadSpec = leadLine?.spec ?? {};
  const isRoll = quote.productGroup === "laminated_roll";
  const isCustom = isCustomQuoteGroup(quote.productGroup);
  const printDetail =
    quote.printType === "rotogravure"
      ? `${PRINT_TYPE_LABEL[quote.printType]} (${
          quote.hasCylinder
            ? "Đã có trục"
            : `Chưa có trục${quote.colorCount ? ` · ${quote.colorCount} màu` : ""}`
        })`
      : PRINT_TYPE_LABEL[quote.printType];
  const customerValue = quote.customer.name + (quote.brand ? ` (${quote.brand})` : "");
  const creatorValue = (
    <>
      {quote.salesperson ?? "—"} (<SmartDate at={quote.createdAt} />)
      {quote.expiresAt ? (
        <>
          {" · Hạn "}
          <SmartDate at={quote.expiresAt} />
        </>
      ) : null}
    </>
  );

  return (
    <div className="quote-cockpit" data-testid="quote-spec-cockpit">
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">{labelFor("entity", "customer")}:</span>
        <span className="quote-cockpit__value">{customerValue}</span>
      </div>
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Nhóm hàng:</span>
        <span className="quote-cockpit__value">{GROUP_LABEL[quote.productGroup]}</span>
      </div>
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Cấu trúc màng:</span>
        <span className="quote-cockpit__value" data-testid="quote-cockpit-material">
          {formatQuoteMaterial(leadSpec)}
        </span>
      </div>
      {!isRoll ? (
        <div className="quote-cockpit__row">
          <span className="quote-cockpit__label">Quy cách túi:</span>
          <span className="quote-cockpit__value" data-testid="quote-cockpit-pouch">
            {formatQuotePouchSummary(leadSpec, quote.productGroup)}
          </span>
        </div>
      ) : null}
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Kích thước:</span>
        <span className="quote-cockpit__value num" data-testid="quote-cockpit-size">
          {formatQuoteSizeSummary(leadSpec, quote.productGroup)}
        </span>
      </div>
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">In ấn:</span>
        <span className="quote-cockpit__value">{printDetail}</span>
      </div>
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Tạo bởi:</span>
        <span className="quote-cockpit__value">{creatorValue}</span>
      </div>

      {!hideLines && quote.lines.length > 0 ? (
        <table className="order-lines quote-variant-table" data-testid="quote-view-lines">
          <thead>
            <tr>
              <th>{isCustom ? "Mẫu in / Sản phẩm" : "Sản phẩm / Quy cách"}</th>
              <th className="num">SL dự kiến</th>
              <th className="num">MOQ</th>
              <th className="num">{labelFor("field", "unit_price")}</th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((line) => {
              const brandSuffix = quote.brand ? ` - ${quote.brand.trim()}` : "";
              const shortName = line.productName.endsWith(brandSuffix)
                ? line.productName.slice(0, -brandSuffix.length)
                : line.productName;
              return (
                <tr key={line.id}>
                  <td>
                    <div className="order-line__name">
                      <strong>{shortName}</strong>
                      <span className="quote-line-brand-hidden">{line.productName}</span>
                    </div>
                    {!isCustom ? (
                      <div className="sales-hint">
                        {formatQuotePouchSummary(line.spec, quote.productGroup)} ·{" "}
                        {formatQuoteSizeSummary(line.spec, quote.productGroup)}
                      </div>
                    ) : null}
                  </td>
                  <td className="num">{quoteQtyLabel(line.quantity, quote.productGroup)}</td>
                  <td className="num">
                    {line.moq !== null ? quoteQtyLabel(line.moq, quote.productGroup) : "—"}
                  </td>
                  <td className="num">
                    {line.unitPrice !== null ? formatAmount(line.unitPrice) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

export function QuotationPriceBreakdown({ quote }: { quote: QuotationView }) {
  const unit = GROUP_UNIT[quote.productGroup];
  const hasPrice = quote.lines.length > 0 && quote.lines.every((line) => line.unitPrice !== null);
  const totalQty = quote.lines.reduce((sum, line) => sum + line.quantity, 0);
  const goodsTotal = quote.lines.reduce(
    (sum, line) => sum + Math.round(line.quantity * (line.unitPrice ?? 0)),
    0,
  );
  const firstUnitPrice = quote.lines[0]?.unitPrice ?? null;
  const uniformUnitPrice =
    firstUnitPrice !== null && quote.lines.every((line) => line.unitPrice === firstUnitPrice)
      ? firstUnitPrice
      : null;
  const preVat = goodsTotal + quote.toolAmount;
  const grandTotal = withVat(preVat);
  const vat = grandTotal - preVat;

  return (
    <div className="quote-split-band">
      <MediaThumb printType={quote.printType} designFileKey={quote.designFileKey} />

      {hasPrice ? (
        <div className="quote-breakdown">
          {uniformUnitPrice !== null ? (
            <div className="quote-breakdown__row">
              <span className="sales-hint">Số lượng × Đơn giá:</span>
              <span className="num">
                {totalQty.toLocaleString("vi-VN", { maximumFractionDigits: 6 })} {unit} ×{" "}
                {formatAmount(uniformUnitPrice)}
              </span>
            </div>
          ) : null}
          <div className="quote-breakdown__row">
            <span className="sales-hint">Tổng tiền hàng:</span>
            <span className="num">{formatAmount(goodsTotal)}</span>
          </div>
          {quote.toolAmount > 0 ? (
            <div className="quote-breakdown__row">
              <span className="sales-hint">
                {quote.printType === "offset"
                  ? `${labelFor("field", "plate_fee")}:`
                  : `Phí trục (${formatAmount(quote.cylinderUnitPrice)} × ${quote.cylinderQuantity} cây):`}
              </span>
              <span className="num">{formatAmount(quote.toolAmount)}</span>
            </div>
          ) : null}
          <div className="quote-breakdown__row">
            <span className="sales-hint">Thuế VAT (8%):</span>
            <span className="num">{formatAmount(vat)}</span>
          </div>
          <div className="quote-breakdown__total">
            <span>{labelFor("money", "grand_total")}:</span>
            <span className="num">{formatAmount(grandTotal)}</span>
          </div>
        </div>
      ) : (
        <div className="quote-split-placeholder">
          {quote.rejectionReason
            ? `Từ chối: ${quote.rejectionReason}`
            : quote.effectiveState === "pending_price"
              ? "Chờ Giám đốc / Quản lý xưởng duyệt giá"
              : "Chưa có giá"}
        </div>
      )}
    </div>
  );
}

export function QuotationPricingPanel({
  quote,
  priceInputs,
  cylQtyInput,
  cylPriceInput,
  plateFeeInput,
  rejectOpen,
  rejectReason,
  formId,
  payload,
  onPriceChange,
  onCylQtyChange,
  onCylPriceChange,
  onPlateFeeChange,
  onRejectReasonChange,
}: {
  quote: QuotationView;
  priceInputs: Record<string, PriceInputRow>;
  cylQtyInput: string;
  cylPriceInput: string;
  plateFeeInput: string;
  rejectOpen: boolean;
  rejectReason: string;
  formId: string;
  payload: string;
  onPriceChange: (lineId: string, patch: Partial<PriceInputRow>) => void;
  onCylQtyChange: (value: string) => void;
  onCylPriceChange: (value: string) => void;
  onPlateFeeChange: (value: string) => void;
  onRejectReasonChange: (value: string) => void;
}) {
  const isCustom = isCustomQuoteGroup(quote.productGroup);
  const firstLine = quote.lines[0];
  const defaultUnitPrice = firstLine ? (priceInputs[firstLine.id]?.unitPrice ?? "") : "";

  return (
    <Form
      id={formId}
      method="post"
      className="quote-pricing-form"
      data-testid="quote-workshop-price-form"
    >
      <input type="hidden" name="intent" value="price-quote" />
      <input type="hidden" name="id" value={quote.id} />
      <input type="hidden" name="payload" value={payload} />

      <table className="order-lines quote-pricing-table" data-testid="quote-view-lines">
        <thead>
          <tr>
            <th>{isCustom ? "Mẫu in / Sản phẩm" : "Sản phẩm / Quy cách"}</th>
            <th className="num">SL dự kiến</th>
            <th className="num">MOQ</th>
            <th className="num">{labelFor("field", "unit_price")}</th>
          </tr>
        </thead>
        <tbody>
          {quote.lines.map((line, index) => {
            const brandSuffix = quote.brand ? ` - ${quote.brand.trim()}` : "";
            const shortName = line.productName.endsWith(brandSuffix)
              ? line.productName.slice(0, -brandSuffix.length)
              : line.productName;
            const currentPrice = priceInputs[line.id]?.unitPrice;
            const displayPrice =
              currentPrice !== undefined
                ? currentPrice
                : index > 0 && isCustom
                  ? defaultUnitPrice
                  : "";
            const currentMoq = priceInputs[line.id]?.moq;
            const displayMoq =
              currentMoq !== undefined
                ? currentMoq
                : String(line.quantity || 1000);

            return (
              <tr key={line.id}>
                <td>
                  <div className="order-line__name">
                    <strong>{shortName}</strong>
                    <span className="quote-line-brand-hidden">{line.productName}</span>
                  </div>
                  {!isCustom ? (
                    <div className="sales-hint">
                      {formatQuotePouchSummary(line.spec, quote.productGroup)} ·{" "}
                      {formatQuoteSizeSummary(line.spec, quote.productGroup)}
                    </div>
                  ) : null}
                </td>
                <td className="num">
                  {line.quantity > 0 ? quoteQtyLabel(line.quantity, quote.productGroup) : "—"}
                </td>
                <td className="num">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`MOQ ${line.productName}`}
                    data-testid={`quote-moq-input-${index}`}
                    className="quote-table-input num"
                    value={formatThousands(displayMoq)}
                    onChange={(event) =>
                      onPriceChange(line.id, { moq: formatThousands(event.target.value) })
                    }
                  />
                </td>
                <td className="num">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Đơn giá ${line.productName}`}
                    data-testid={`quote-price-input-${index}`}
                    className="quote-table-input num"
                    placeholder="Nhập giá..."
                    value={formatThousands(displayPrice)}
                    onChange={(event) => {
                      const val = formatThousands(event.target.value);
                      onPriceChange(line.id, { unitPrice: val });
                      if (index === 0 && isCustom) {
                        for (let i = 1; i < quote.lines.length; i++) {
                          const other = quote.lines[i];
                          if (
                            other &&
                            (priceInputs[other.id]?.unitPrice === undefined ||
                              priceInputs[other.id]?.unitPrice === "")
                          ) {
                            onPriceChange(other.id, { unitPrice: val });
                          }
                        }
                      }
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {quote.designFileKey ? (
        <div className="quote-pricing-thumb-card">
          <div className="quote-pricing-thumb-card__preview">
            <MediaThumb printType={quote.printType} designFileKey={quote.designFileKey} />
          </div>
          <div className="quote-pricing-thumb-card__info">
            <span className="quote-boxed-row__label">Mẫu thiết kế đính kèm</span>
            <span className="sales-hint">{quote.designFileKey}</span>
          </div>
        </div>
      ) : null}

      {quote.printType === "rotogravure" && quote.hasCylinder === false ? (
        <div className="quote-pricing-tool-row">
          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">Trục chưa VAT:</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label={labelFor("field", "print_tool_price")}
              data-testid="quote-price-cyl-unit"
              className="quote-boxed-row__input num"
              value={formatThousands(cylPriceInput)}
              onChange={(event) => onCylPriceChange(formatThousands(event.target.value))}
            />
          </div>
          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">SL trục:</span>
            <input
              type="number"
              min={1}
              step={1}
              aria-label="Số lượng trục"
              data-testid="quote-price-cyl-qty"
              className="quote-boxed-row__input num"
              value={cylQtyInput || String(quote.colorCount ?? 1)}
              onChange={(event) => onCylQtyChange(event.target.value)}
            />
          </div>
        </div>
      ) : null}

      {quote.printType === "offset" ? (
        <div className="quote-pricing-tool-row">
          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">{labelFor("field", "plate_fee")}:</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label={labelFor("field", "plate_fee")}
              data-testid="quote-price-plate-fee"
              className="quote-boxed-row__input num"
              value={formatThousands(plateFeeInput)}
              onChange={(event) => onPlateFeeChange(formatThousands(event.target.value))}
            />
          </div>
        </div>
      ) : null}

      {rejectOpen ? (
        <div className="quote-boxed-row quote-boxed-row--danger">
          <span className="quote-boxed-row__label">{labelFor("field", "rejection_reason")}:</span>
          <input
            type="text"
            aria-label={labelFor("field", "rejection_reason")}
            data-testid="quote-reject-reason"
            className="quote-boxed-row__input"
            placeholder="Nhập lý do từ chối..."
            value={rejectReason}
            onChange={(event) => onRejectReasonChange(event.target.value)}
          />
        </div>
      ) : null}
    </Form>
  );
}
