import { labelFor } from "../../../labels/index.ts";
import {
  DesignAppendix,
  Letterhead,
  Signatures,
  Watermark,
} from "../../platform/public.ts";
import { formatDocumentDate } from "../../platform/public.ts";
import {
  printHtmlInIsolatedIframe,
} from "../../platform/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import type { PurchaseOrderView } from "./types.ts";
import { designFileUrl } from "../../sales/public.ts";

export const PURCHASE_PRINT_SHEET_ID = "v3-print-sheet-purchase-order";

export const printPurchaseOrderSheet = (): void => {
  if (typeof document === "undefined") return;
  const bodyHtml = document.getElementById(PURCHASE_PRINT_SHEET_ID)?.innerHTML;
  if (!bodyHtml) return;
  printHtmlInIsolatedIframe(bodyHtml, "default");
};

export const shouldIncludePurchaseImagePage = (order: PurchaseOrderView): boolean =>
  order.lines.some((l) => l.kind === "printed_film" || l.kind === "pouch") &&
  order.designFileKey !== null;

export const PurchaseOrderPrintSheet = ({ order }: { order: PurchaseOrderView }) => (
  <div className="print-sheet print-page">
    <Watermark />
    <Letterhead />
    <div className="print-title">
      <h1>ĐƠN MUA HÀNG</h1>
      <div className="meta">
        Nhà cung cấp: <b>{order.supplier.name}</b> &nbsp;|&nbsp; Ngày đặt:{" "}
        <b>{formatDocumentDate(order.createdAt)}</b>
      </div>
    </div>
    <div className="print-customer">
      <table>
        <tbody>
          <tr>
            <td className="lbl">Nhà cung cấp:</td>
            <td>
              <b>{order.supplier.name}</b>
            </td>
          </tr>
          <tr>
            <td className="lbl">Số đơn mua:</td>
            <td>{order.code}</td>
          </tr>
          <tr>
            <td className="lbl">Tiền hàng (chưa VAT):</td>
            <td>
              <b>{formatMoney(order.subtotal)}</b>
            </td>
          </tr>
          <tr>
            <td className="lbl">VAT (8%):</td>
            <td>
              <b>{formatMoney(order.vat)}</b>
            </td>
          </tr>
          <tr>
            <td className="lbl">Tổng cộng:</td>
            <td>
              <b>{formatMoney(order.amount)}</b>
            </td>
          </tr>
          {order.note ? (
            <tr>
              <td className="lbl">Ghi chú:</td>
              <td>{order.note}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
    <table className="print-table">
      <thead>
        <tr>
          <th scope="col">Tên hàng</th>
          <th scope="col">Số lượng</th>
          <th scope="col">Đơn vị</th>
          <th scope="col">Thành tiền</th>
        </tr>
      </thead>
      <tbody>
        {order.lines.map((l) => (
          <tr key={l.id}>
            <td>{l.fullName ?? l.name}</td>
            <td style={{ textAlign: "right" }}>{formatNumber(l.quantity)}</td>
            <td>{labelFor("unit", l.unit)}</td>
            <td style={{ textAlign: "right" }}>{formatMoney(l.lineAmount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <Signatures left="ĐẠI DIỆN BÊN MUA" right="ĐẠI DIỆN NHÀ CUNG CẤP" />
    {shouldIncludePurchaseImagePage(order) && order.designFileKey ? (
      <DesignAppendix
        title="PHỤ LỤC: HÌNH ẢNH THIẾT KẾ DUYỆT MẪU"
        docLabel="Đính kèm theo đơn mua hàng số:"
        docCode={order.code}
        dateIso={order.createdAt}
        imageUrl={designFileUrl(order.designFileKey)}
      />
    ) : null}
  </div>
);
