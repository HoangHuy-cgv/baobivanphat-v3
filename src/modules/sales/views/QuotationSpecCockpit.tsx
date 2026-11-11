import { Form } from "react-router";

import { allowsDecimalQuantity } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import { formatAmount, orderDateLabel } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  formatQuoteMaterial,
  formatQuotePouchSummary,
  formatQuoteSizeSummary,
  quoteQtyLabel,
} from "./quotation-frame.ts";

export type PriceInputRow = { unitPrice: string; moq: string };

export function QuotationSpecCockpit({ quote }: { quote: QuotationView }) {
  const leadLine = quote.lines[0];
  const leadSpec = leadLine?.spec ?? {};
  const isRoll = quote.productGroup === "laminated_roll";
  const isCustom = quote.productGroup === "laminated_pouch" || isRoll;
  const printDetail =
    quote.printType === "rotogravure"
      ? `${PRINT_TYPE_LABEL[quote.printType]} (${
          quote.hasCylinder
            ? "Đã có trục"
            : `Chưa có trục${quote.colorCount ? ` · ${quote.colorCount} màu` : ""}`
        })`
      : PRINT_TYPE_LABEL[quote.printType];
  const customerValue = quote.customer.name + (quote.brand ? ` (${quote.brand})` : "");
  const creatorValue =
    `${quote.salesperson ?? "—"} (${orderDateLabel(quote.createdAt)})` +
    (quote.expiresAt ? ` · Hạn ${orderDateLabel(quote.expiresAt)}` : "");

  return (
    <div className="quote-cockpit" data-testid="quote-spec-cockpit">
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Khách hàng:</span>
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
      {quote.lines.length === 1 && leadLine ? (
        <>
          <div className="quote-cockpit__row">
            <span className="quote-cockpit__label">SL khách đặt:</span>
            <span className="quote-cockpit__value num">
              {quoteQtyLabel(leadLine.quantity, quote.productGroup)}
            </span>
          </div>
          <div className="quote-cockpit__row">
            <span className="quote-cockpit__label">SL tối thiểu:</span>
            <span className="quote-cockpit__value num">
              {leadLine.moq !== null
                ? quoteQtyLabel(leadLine.moq, quote.productGroup)
                : "Chưa xác định"}
            </span>
          </div>
        </>
      ) : null}
      <div className="quote-cockpit__row">
        <span className="quote-cockpit__label">Tạo bởi:</span>
        <span className="quote-cockpit__value">{creatorValue}</span>
      </div>

      {quote.lines.length > 1 ? (
        <table className="order-lines quote-variant-table" data-testid="quote-view-lines">
          <thead>
            <tr>
              <th>{isCustom ? "Mẫu in / Sản phẩm" : "Sản phẩm / Quy cách"}</th>
              <th className="num">SL đặt</th>
              <th className="num">MOQ</th>
              <th className="num">Đơn giá</th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((line) => (
              <tr key={line.id}>
                <td>
                  <div className="order-line__name">{line.productName}</div>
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
            ))}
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
  const vat = Math.round(preVat * 0.08);
  const grandTotal = preVat + vat;

  return (
    <div className="quote-split-band">
      <div className="order-thumb quote-media-thumb">
        {quote.printType === "no_print" ? (
          <span className="sales-hint">Không in</span>
        ) : quote.designFileKey ? (
          <span>{quote.designFileKey}</span>
        ) : (
          <span className="sales-hint">Hình chụp / mẫu</span>
        )}
      </div>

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
                  ? "Phí khuôn in:"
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
            <span>Tổng cộng:</span>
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
  const isCustom =
    quote.productGroup === "laminated_pouch" || quote.productGroup === "laminated_roll";
  const moqStep = allowsDecimalQuantity(quote.productGroup) ? "any" : "1";
  const editableLines = isCustom ? quote.lines.slice(0, 1) : quote.lines;

  return (
    <Form
      id={formId}
      method="post"
      className="quote-split-band"
      data-testid="quote-workshop-price-form"
    >
      <input type="hidden" name="intent" value="price-quote" />
      <input type="hidden" name="id" value={quote.id} />
      <input type="hidden" name="payload" value={payload} />

      <div className="order-thumb quote-media-thumb">
        {quote.printType === "no_print" ? (
          <span className="sales-hint">Không in</span>
        ) : quote.designFileKey ? (
          <span>{quote.designFileKey}</span>
        ) : (
          <span className="sales-hint">Hình chụp / mẫu</span>
        )}
      </div>

      <div className="quote-pricing-stack">
        {editableLines.map((line, index) => (
          <div key={line.id} className="quote-pricing-group">
            {!isCustom && quote.lines.length > 1 ? (
              <div className="sales-hint">{line.productName}</div>
            ) : null}
            <div className="quote-boxed-row">
              <span className="quote-boxed-row__label">Giá chưa VAT:</span>
              <input
                type="number"
                min={1}
                step={1}
                aria-label={`Đơn giá ${line.productName}`}
                data-testid={`quote-price-input-${index}`}
                className="quote-boxed-row__input num"
                value={priceInputs[line.id]?.unitPrice ?? ""}
                onChange={(event) => onPriceChange(line.id, { unitPrice: event.target.value })}
              />
            </div>
            <div className="quote-boxed-row">
              <span className="quote-boxed-row__label">SL tối thiểu:</span>
              <input
                type="number"
                min={allowsDecimalQuantity(quote.productGroup) ? "0.000001" : "1"}
                step={moqStep}
                aria-label={`MOQ ${line.productName}`}
                data-testid={`quote-moq-input-${index}`}
                className="quote-boxed-row__input num"
                value={priceInputs[line.id]?.moq ?? String(line.quantity)}
                onChange={(event) => onPriceChange(line.id, { moq: event.target.value })}
              />
            </div>
          </div>
        ))}

        {quote.printType === "rotogravure" && quote.hasCylinder === false ? (
          <>
            <div className="quote-boxed-row">
              <span className="quote-boxed-row__label">Trục chưa VAT:</span>
              <input
                type="number"
                min={0}
                step={1}
                aria-label="Đơn giá trục"
                data-testid="quote-price-cyl-unit"
                className="quote-boxed-row__input num"
                value={cylPriceInput}
                onChange={(event) => onCylPriceChange(event.target.value)}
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
          </>
        ) : null}

        {quote.printType === "offset" ? (
          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">Phí khuôn in:</span>
            <input
              type="number"
              min={0}
              step={1}
              aria-label="Phí khuôn in"
              data-testid="quote-price-plate-fee"
              className="quote-boxed-row__input num"
              value={plateFeeInput}
              onChange={(event) => onPlateFeeChange(event.target.value)}
            />
          </div>
        ) : null}

        {rejectOpen ? (
          <div className="quote-boxed-row quote-boxed-row--danger">
            <span className="quote-boxed-row__label">Lý do từ chối:</span>
            <input
              type="text"
              aria-label="Lý do từ chối"
              data-testid="quote-reject-reason"
              className="quote-boxed-row__input"
              placeholder="Nhập lý do từ chối..."
              value={rejectReason}
              onChange={(event) => onRejectReasonChange(event.target.value)}
            />
          </div>
        ) : null}
      </div>
    </Form>
  );
}
