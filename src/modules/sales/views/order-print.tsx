import {
  BANK,
  capitalizeWords,
  COMPANY,
  ContractTermsList,
  CONTRACT_TERMS,
  CONTRACT_TERMS_READY_MADE,
  customPayments,
  DesignAppendix,
  fmtVND,
  formatDocumentDate,
  GoodsTable,
  Letterhead,
  NotesBlock,
  NOTES_CUSTOM,
  NOTES_READY_MADE,
  PaymentBlock,
  printHtmlInIsolatedIframe,
  readyMadePayments,
  Signatures,
  SingleSignature,
  VAT_RATE_PERCENT,
  Watermark,
  type GoodsLine,
  type IsolatedPrintKind,
  type PaymentLine,
} from "../../platform/public.ts";
import type { OrderView, ProductGroup } from "../model/order.ts";
import { lineGoodsFromMicros } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import { GROUP_UNIT } from "./labels.ts";
import { designFileUrl } from "./MediaThumb.tsx";
import { quotationSpecLines } from "./quotation-frame.ts";

export type SalesPrintDoc =
  | "quotation"
  | "order"
  | "contract"
  | "production"
  | "payment_request"
  | "delivery"
  | "settlement";

export const SALES_PRINT_DOC_LABEL: Record<SalesPrintDoc, string> = {
  quotation: "Báo giá",
  order: "Đơn đặt hàng",
  contract: "Hợp đồng mua bán",
  production: "Lệnh sản xuất",
  payment_request: "Thông báo thanh toán",
  delivery: "Phiếu xuất kho",
  settlement: "Biên bản đối soát công nợ",
};

export const ORDER_DRAWER_PRINT_DOCS: SalesPrintDoc[] = [
  "order",
  "contract",
  "production",
  "payment_request",
  "delivery",
  "settlement",
];

const printKindFor = (doc: SalesPrintDoc): IsolatedPrintKind =>
  doc === "delivery" ? "delivery" : doc === "order" || doc === "contract" ? "contract" : "default";

export const sheetElementId = (doc: SalesPrintDoc): string => `v3-print-sheet-${doc}`;

export const printSalesSheet = (doc: SalesPrintDoc): void => {
  if (typeof document === "undefined") return;
  const bodyHtml = document.getElementById(sheetElementId(doc))?.innerHTML;
  if (!bodyHtml) return;
  printHtmlInIsolatedIframe(bodyHtml, printKindFor(doc));
};

const isReadyMadeGroup = (group: ProductGroup | null): boolean =>
  group === "tui_ngcs" || group === "single_film_pouch";

const unitFor = (group: ProductGroup): string => GROUP_UNIT[group];


export const quotationPrintModel = (quote: QuotationView): {
  lines: GoodsLine[];
  goods: number;
  tool: number;
  grand: number;
  payments: PaymentLine[];
  notes: readonly string[];
  readyMade: boolean;
} => {
  const readyMade = isReadyMadeGroup(quote.productGroup);
  const goodsLines: GoodsLine[] = quote.lines.map((l) => ({
    name: l.productName,
    specs: quotationSpecLines(l.spec, quote.productGroup),
    unit: unitFor(quote.productGroup),
    qty: l.quantity,
    price: l.unitPrice ?? 0,
    amount: l.unitPrice === null ? 0 : lineGoodsFromMicros(l.quantityMicros, l.unitPrice),
  }));
  const toolLines: GoodsLine[] = [];
  if (quote.cylinderQuantity > 0 && quote.cylinderUnitPrice > 0) {
    toolLines.push({
      name: `Trục in ống đồng ${quote.cylinderQuantity} màu`,
      specs: [],
      unit: "trục",
      qty: quote.cylinderQuantity,
      price: quote.cylinderUnitPrice,
      amount: quote.cylinderQuantity * quote.cylinderUnitPrice,
    });
  }
  if (quote.plateFee > 0) {
    toolLines.push({
      name: "Phí chế bản in",
      specs: [],
      unit: "lần",
      qty: 1,
      price: quote.plateFee,
      amount: quote.plateFee,
    });
  }
  const lines = [...goodsLines, ...toolLines];
  const goods = goodsLines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  const tool = quote.toolAmount;
  const grand = Math.round((goods + tool) * (1 + VAT_RATE_PERCENT / 100));
  const shaft = quote.printType === "rotogravure" ? tool : 0;
  return {
    lines,
    goods,
    tool,
    grand,
    payments: readyMade
      ? readyMadePayments(goods, VAT_RATE_PERCENT)
      : customPayments(goods, shaft, VAT_RATE_PERCENT),
    notes: readyMade ? NOTES_READY_MADE : NOTES_CUSTOM,
    readyMade,
  };
};

export const QuotationPrintSheet = ({ quote }: { quote: QuotationView }) => {
  const m = quotationPrintModel(quote);
  return (
    <div className="print-sheet print-page">
      <Watermark />
      <Letterhead />
      <div className="print-title">
        <h1>BẢNG BÁO GIÁ</h1>
        <div className="meta">
          Mã báo giá: <b>{quote.code}</b> &nbsp;|&nbsp; Ngày báo giá:{" "}
          <b>{formatDocumentDate(quote.createdAt)}</b>
        </div>
      </div>
      <div className="print-customer">
        <table>
          <tbody>
            <tr>
              <td className="lbl">Kính gửi:</td>
              <td>
                <b>{quote.customer.name}</b>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="print-intro">
          Công ty TNHH SXTM Bao Bì Vạn Phát trân trọng gửi đến Quý khách hàng bảng báo giá bao bì
          như sau:
        </p>
      </div>
      <GoodsTable
        lines={m.lines}
        vatRatePercent={VAT_RATE_PERCENT}
        totals={{ subtotal: m.goods + m.tool, vat: m.grand - m.goods - m.tool, grand: m.grand }}
      />
      {quote.toolAmount > 0 && quote.printType === "rotogravure" ? (
        <div className="print-words">Dùng bao nhiêu màu, tính bấy nhiêu cây trục.</div>
      ) : null}
      <NotesBlock title="Ghi chú & Điều khoản thực hiện:" notes={m.notes} />
      <PaymentBlock payments={m.payments} />
      <SingleSignature org="CÔNG TY BAO BÌ VẠN PHÁT" role="Giám Đốc" />
      {quote.designFileKey ? (
        <DesignAppendix
          title="PHỤ LỤC: HÌNH ẢNH THIẾT KẾ DUYỆT MẪU"
          docLabel="Đính kèm theo báo giá số:"
          docCode={quote.code}
          dateIso={quote.createdAt}
          imageUrl={designFileUrl(quote.designFileKey)}
        />
      ) : null}
    </div>
  );
};


const toolRowsFor = (order: Pick<OrderView, "tool" | "toolChargeAmount">): GoodsLine[] => {
  const rows: GoodsLine[] = [];
  if (order.tool.cylinderQuantity > 0 && order.tool.cylinderUnitPrice > 0) {
    rows.push({
      name: `Trục in ống đồng ${order.tool.cylinderQuantity} màu`,
      specs: [],
      unit: "trục",
      qty: order.tool.cylinderQuantity,
      price: order.tool.cylinderUnitPrice,
      amount: order.tool.cylinderQuantity * order.tool.cylinderUnitPrice,
    });
  }
  if (order.tool.plateFee > 0) {
    rows.push({
      name: "Phí chế bản in",
      specs: [],
      unit: "lần",
      qty: 1,
      price: order.tool.plateFee,
      amount: order.tool.plateFee,
    });
  }
  if (order.toolChargeAmount > 0) {
    rows.push({
      name: "Trục in phát sinh (đã duyệt)",
      specs: [],
      unit: "khoản",
      qty: 1,
      price: order.toolChargeAmount,
      amount: order.toolChargeAmount,
    });
  }
  return rows;
};

const bookedGoodsLines = (order: OrderView): GoodsLine[] =>
  order.lines.map((l) => ({
    name: l.productName,
    specs: [],
    unit: unitFor(l.productGroup),
    qty: l.quantity,
    price: l.unitPrice ?? 0,
    amount: l.unitPrice === null ? 0 : lineGoodsFromMicros(l.quantityMicros, l.unitPrice),
  }));

export const bookedTotals = (order: OrderView): { subtotal: number; vat: number; grand: number; lines: GoodsLine[] } => {
  const lines = [...bookedGoodsLines(order), ...toolRowsFor(order)];
  const subtotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  return { subtotal, vat: order.orderTotal - subtotal, grand: order.orderTotal, lines };
};

export const OrderPrintSheet = ({ order }: { order: OrderView }) => {
  const readyMade = isReadyMadeGroup(order.productGroup);
  const t = bookedTotals(order);
  const words = capitalizeWords(t.grand);
  return (
    <div className="contract-doc">
      <Watermark />
      <Letterhead />
      <div className="doc-title-box">
        <div className="doc-title">ĐƠN ĐẶT HÀNG</div>
        <div className="doc-meta">
          Số: <b>{order.code}</b> &nbsp;•&nbsp; Ngày đặt: <b>{formatDocumentDate(order.createdAt)}</b>
        </div>
      </div>
      <div className="customer-info-box">
        <table className="customer-table">
          <tbody>
            <tr>
              <td className="lbl">Khách hàng:</td>
              <td className="val" colSpan={3}>
                {order.customer.name}
              </td>
            </tr>
            <tr>
              <td className="lbl">Mã số thuế:</td>
              <td className="val">{order.customer.taxCode ?? "—"}</td>
              <td className="lbl">Điện thoại:</td>
              <td className="val">{order.customer.contactPhone ?? "—"}</td>
            </tr>
            <tr>
              <td className="lbl">Địa chỉ nhận hàng:</td>
              <td className="val" colSpan={3}>
                {order.customer.shippingAddress ?? "—"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <table className="items-table">
        <colgroup>
          <col style={{ width: "4%" }} />
          <col style={{ width: "46%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "16%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">STT</th>
            <th scope="col">Tên hàng &amp; Quy cách kỹ thuật</th>
            <th scope="col">ĐVT</th>
            <th scope="col">Số lượng</th>
            <th scope="col">Đơn giá (VNĐ)</th>
            <th scope="col">Thành tiền (VNĐ)</th>
          </tr>
        </thead>
        <tbody>
          {t.lines.map((l, i) => (
            <tr key={i}>
              <td className="col-c">{i + 1}</td>
              <td>
                <div className="item-title">{l.name}</div>
              </td>
              <td className="col-c">{l.unit}</td>
              <td className="col-r">
                <b>{fmtVND(l.qty)}</b>
              </td>
              <td className="col-r">{fmtVND(l.price)}</td>
              <td className="col-r">
                <b>{fmtVND(l.amount ?? 0)}</b>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="summary-tr">
            <td colSpan={5} className="col-r">
              Tổng Tiền Hàng Chưa VAT:
            </td>
            <td className="col-r">
              <b>{fmtVND(t.subtotal)}</b>
            </td>
          </tr>
          <tr className="summary-tr">
            <td colSpan={5} className="col-r">
              Thuế GTGT (VAT {VAT_RATE_PERCENT}%):
            </td>
            <td className="col-r">
              <b>{fmtVND(t.vat)}</b>
            </td>
          </tr>
          <tr className="summary-tr grand-total-tr">
            <td colSpan={5} className="col-r grand-total-lbl">
              TỔNG CỘNG THANH TOÁN:
            </td>
            <td className="col-r grand-total">{fmtVND(t.grand)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="words-line">
        <b>Bằng chữ:</b> {words} đồng.
      </div>
      <div className="terms-box">
        <div className="terms-title">Tiến độ thanh toán &amp; Điều khoản thực hiện</div>
        <ul>
          {readyMade ? (
            <li>
              <b>Đợt 1 (Đặt cọc):</b> 50% tiền hàng ngay khi duyệt mẫu để tiến hành sản xuất (in
              lụa).
            </li>
          ) : (
            <li>
              <b>Đợt 1 (Đặt cọc):</b> 50% tiền hàng + 100% tiền trục in ngay khi xác nhận đơn đặt
              hàng và duyệt file thiết kế.
            </li>
          )}
          <li>
            <b>Đợt 2 (Tất toán):</b> 50% tiền hàng còn lại trước khi đóng vòi (đối với túi có vòi)
            hoặc trước khi giao hàng xuất kho.
          </li>
          <li>
            <b>Tài khoản thụ hưởng:</b> {BANK.account} – {BANK.bank} {BANK.branch}
            <br />
            <b>Tên người thụ hưởng:</b> {COMPANY.name}.
          </li>
          {readyMade ? (
            <li>
              <b>Dung sai sản xuất:</b> Đơn hàng không áp dụng dung sai; số lượng thực xuất = số
              lượng đặt hàng.
            </li>
          ) : (
            <li>
              <b>Dung sai sản xuất:</b> Giao vượt tối đa +20% theo quy chuẩn ngành bao bì màng
              ghép phức hợp; tính tiền theo số lượng thực xuất (thực giao – thực thu).
            </li>
          )}
          {readyMade ? (
            <li>
              <b>Thời gian giao hàng:</b> 06 – 08 ngày làm việc kể từ ngày duyệt mẫu (trừ T7, Chủ
              nhật, ngày lễ).
            </li>
          ) : (
            <li>
              <b>Thời gian giao hàng:</b> 17 – 22 ngày làm việc kể từ ngày hoàn tất trục in và ký
              duyệt mẫu (trừ Chủ nhật, ngày lễ).
            </li>
          )}
          <li>
            <b>Bản quyền thương hiệu:</b> Khách hàng cam kết chịu trách nhiệm 100% về tính hợp
            pháp của nhãn hiệu và nội dung in ấn.
          </li>
        </ul>
      </div>
      <div className="sign-container">
        <table className="sign-table">
          <tbody>
            <tr>
              <td style={{ width: "50%" }}>
                <div className="sign-header">ĐẠI DIỆN KHÁCH HÀNG</div>
                <div className="sign-hint">(Ký duyệt &amp; đóng dấu xác nhận đặt hàng)</div>
                <div className="sign-space" />
              </td>
              <td style={{ width: "50%" }}>
                <div className="sign-header">ĐẠI DIỆN VẠN PHÁT</div>
                <div className="sign-hint">(Ký duyệt &amp; đóng dấu xác nhận nhận đơn)</div>
                <div className="sign-space" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {order.designFileKey ? (
        <DesignAppendix
          title="PHỤ LỤC: HÌNH ẢNH THIẾT KẾ DUYỆT MẪU"
          docLabel="Đính kèm theo đơn đặt hàng số:"
          docCode={order.code}
          dateIso={order.createdAt}
          imageUrl={designFileUrl(order.designFileKey)}
        />
      ) : null}
    </div>
  );
};

export const ContractPrintSheet = ({ order }: { order: OrderView }) => {
  const readyMade = isReadyMadeGroup(order.productGroup);
  const terms = readyMade ? CONTRACT_TERMS_READY_MADE : CONTRACT_TERMS;
  const t = bookedTotals(order);
  const words = capitalizeWords(t.grand);
  return (
    <div className="contract-doc">
      <Watermark />
      <Letterhead />
      <div className="doc-title-box">
        <div className="doc-title">HỢP ĐỒNG MUA BÁN</div>
        <div className="doc-meta">
          Số hợp đồng: <b>HĐ-{order.code}</b> &nbsp;•&nbsp; Ngày lập:{" "}
          <b>{formatDocumentDate(order.createdAt)}</b>
        </div>
      </div>
      <table className="parties-table">
        <tbody>
          <tr>
            <td className="party-box" style={{ width: "50%" }}>
              <div className="party-title">BÊN A: BÊN BÁN (VẠN PHÁT)</div>
              <div className="party-line">
                <b>Đơn vị:</b> CÔNG TY TNHH TM SX BAO BÌ VẠN PHÁT
              </div>
              <div className="party-line">
                <b>Mã số thuế:</b> 0314587660 &nbsp;|&nbsp; <b>Hotline:</b> 0941.201.949
              </div>
              <div className="party-line">
                <b>Nhà máy:</b> 336 Đoàn Nguyễn Tuấn, Hưng Long, Bình Chánh, TP.HCM
              </div>
              <div className="party-line">
                <b>Tài khoản:</b> 060158384267 – Sacombank CN Bình Chánh
              </div>
              <div className="party-line">
                <b>Đại diện:</b> {COMPANY.repName} – {COMPANY.repRole}
              </div>
            </td>
            <td className="party-box" style={{ width: "50%" }}>
              <div className="party-title">BÊN B: BÊN MUA (KHÁCH HÀNG)</div>
              <div className="party-line">
                <b>Đơn vị:</b> {order.customer.name.toUpperCase()}
              </div>
              <div className="party-line">
                <b>Mã số thuế:</b> {order.customer.taxCode ?? "—"} &nbsp;|&nbsp;{" "}
                <b>Điện thoại:</b> {order.customer.contactPhone ?? "—"}
              </div>
              <div className="party-line">
                <b>Địa chỉ:</b> {order.customer.shippingAddress ?? "—"}
              </div>
              <div className="party-line">
                <b>Đại diện:</b> Giám Đốc hoặc Người Đại Diện Hợp Pháp
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <table className="items-table">
        <colgroup>
          <col style={{ width: "4%" }} />
          <col style={{ width: "46%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "16%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">STT</th>
            <th scope="col">Tên hàng &amp; Quy cách kỹ thuật</th>
            <th scope="col">ĐVT</th>
            <th scope="col">Số lượng</th>
            <th scope="col">Đơn giá (VNĐ)</th>
            <th scope="col">Thành tiền (VNĐ)</th>
          </tr>
        </thead>
        <tbody>
          {t.lines.map((l, i) => (
            <tr key={i}>
              <td className="col-c">{i + 1}</td>
              <td>
                <div className="item-title">{l.name}</div>
              </td>
              <td className="col-c">{l.unit}</td>
              <td className="col-r">
                <b>{fmtVND(l.qty)}</b>
              </td>
              <td className="col-r">{fmtVND(l.price)}</td>
              <td className="col-r">
                <b>{fmtVND(l.amount ?? 0)}</b>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="summary-tr">
            <td colSpan={5} className="col-r">
              Tổng Tiền Hàng Chưa VAT:
            </td>
            <td className="col-r">
              <b>{fmtVND(t.subtotal)}</b>
            </td>
          </tr>
          <tr className="summary-tr">
            <td colSpan={5} className="col-r">
              Thuế GTGT (VAT {VAT_RATE_PERCENT}%):
            </td>
            <td className="col-r">
              <b>{fmtVND(t.vat)}</b>
            </td>
          </tr>
          <tr className="summary-tr grand-total-tr">
            <td colSpan={5} className="col-r grand-total-lbl">
              TỔNG GIÁ TRỊ HỢP ĐỒNG:
            </td>
            <td className="col-r grand-total">{fmtVND(t.grand)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="words-line">
        <b>Bằng chữ:</b> {words} đồng.
      </div>
      <ContractTermsList terms={terms} />
      <div className="sign-container">
        <table className="sign-table">
          <tbody>
            <tr>
              <td style={{ width: "50%" }}>
                <div className="sign-header">ĐẠI DIỆN BÊN B (KHÁCH HÀNG)</div>
                <div className="sign-hint">(Ký duyệt, ghi rõ họ tên &amp; đóng dấu)</div>
                <div className="sign-space" />
              </td>
              <td style={{ width: "50%" }}>
                <div className="sign-header">ĐẠI DIỆN BÊN A (VẠN PHÁT)</div>
                <div className="sign-hint">(Ký duyệt, ghi rõ họ tên &amp; đóng dấu)</div>
                <div className="sign-space" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {order.designFileKey ? (
        <DesignAppendix
          title="PHỤ LỤC: HÌNH ẢNH THIẾT KẾ DUYỆT MẪU"
          docLabel="Đính kèm theo hợp đồng số:"
          docCode={`HĐ-${order.code}`}
          dateIso={order.createdAt}
          imageUrl={designFileUrl(order.designFileKey)}
        />
      ) : null}
    </div>
  );
};


const settledLines = (order: OrderView): GoodsLine[] =>
  order.lines.map((l) => {
    const qty = l.ledger.settled > 0 ? l.ledger.settled : l.quantity;
    return { name: l.productName, specs: [], unit: unitFor(l.productGroup), qty, price: l.unitPrice ?? 0, amount: l.lineAmount };
  });

export const settledTotals = (
  order: OrderView,
): { subtotal: number; vat: number; grand: number; lines: GoodsLine[] } => {
  const lines = [...settledLines(order), ...toolRowsFor(order)];
  const subtotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
  return { subtotal, vat: order.settlementTotal - subtotal, grand: order.settlementTotal, lines };
};

const StationShell = ({
  title,
  order,
  children,
}: {
  title: string;
  order: OrderView;
  children: React.ReactNode;
}) => (
  <div className="print-sheet print-page">
    <Watermark />
    <Letterhead />
    <div className="print-title">
      <h1>{title}</h1>
      <div className="meta">
        Mã đơn hàng: <b>{order.code}</b> &nbsp;|&nbsp; Ngày lập:{" "}
        <b>{formatDocumentDate(order.createdAt)}</b>
      </div>
    </div>
    {children}
  </div>
);

const WORKSHOP_STEPS = ["Ghép", "Chia cuộn", "Cắt", "Phụ kiện"] as const;

export const StationPrintSheet = ({
  doc,
  order,
}: {
  doc: "production" | "payment_request" | "delivery" | "settlement";
  order: OrderView;
}) => {
  if (doc === "delivery") {
    const lines = settledLines(order);
    return (
      <div className="delivery-doc">
        <Watermark />
        <div className="doc-title-box">
          <div className="doc-title">PHIẾU XUẤT KHO</div>
          <div className="doc-meta">
            Số phiếu: <b>{order.code}</b> &nbsp;•&nbsp; Ngày xuất:{" "}
            <b>{formatDocumentDate(order.createdAt)}</b> &nbsp;•&nbsp; Theo đơn hàng:{" "}
            <b>{order.code}</b>
          </div>
        </div>
        <div className="info-box">
          <table className="info-table">
            <tbody>
              <tr>
                <td className="lbl">Khách hàng:</td>
                <td className="val" colSpan={3}>
                  {order.customer.name.toUpperCase()}
                </td>
              </tr>
              <tr>
                <td className="lbl">Kho xuất hàng:</td>
                <td className="val" colSpan={3}>
                  Kho Bình Chánh — 336 Đoàn Nguyễn Tuấn, Xã Hưng Long, H. Bình Chánh, TP.HCM
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <table className="items-table">
          <colgroup>
            <col style={{ width: "5%" }} />
            <col style={{ width: "45%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">STT</th>
              <th scope="col">Tên hàng hóa &amp; Quy cách bao bì</th>
              <th scope="col">ĐVT</th>
              <th scope="col">Số lượng yêu cầu</th>
              <th scope="col">Thực xuất</th>
              <th scope="col">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="col-c">{i + 1}</td>
                <td>
                  <div className="item-title">{l.name}</div>
                </td>
                <td className="col-c">{l.unit}</td>
                <td className="col-r">{fmtVND(order.lines[i]?.quantity ?? l.qty)}</td>
                <td className="col-r">
                  <b>{fmtVND(l.qty)}</b>
                </td>
                <td className="col-c">Đủ chuẩn</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="sign-container">
          <table className="sign-table">
            <tbody>
              <tr>
                {[
                  ["NGƯỜI LẬP BIỂU", "(Ký, ghi rõ họ tên)"],
                  ["THỦ KHO XUẤT", "(Ký xác nhận xuất)"],
                  ["NGƯỜI GIAO HÀNG", "(Ký xác nhận nhận)"],
                  ["KHÁCH HÀNG NHẬN", "(Ký, ghi rõ họ tên)"],
                ].map(([role, sub]) => (
                  <td key={role} style={{ width: "25%" }}>
                    <div className="sign-header">{role}</div>
                    <div className="sign-hint">{sub}</div>
                    <div className="sign-space" />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (doc === "production") {
    const t = bookedTotals(order);
    return (
      <StationShell title="LỆNH SẢN XUẤT" order={order}>
        <GoodsTable
          lines={t.lines}
          vatRatePercent={VAT_RATE_PERCENT}
          totals={t}
        />
        <div className="print-notes">
          <div className="print-notes-title">Công đoạn xưởng:</div>
          <table className="print-table">
            <thead>
              <tr>
                {WORKSHOP_STEPS.map((s) => (
                  <th scope="col" key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {WORKSHOP_STEPS.map((s) => (
                  <td key={s} style={{ textAlign: "center" }}>
                    ☐
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {order.note ? <NotesBlock title="Ghi chú sản xuất:" notes={[order.note]} /> : null}
        <Signatures left="QUẢN LÝ XƯỞNG" right="TRƯỞNG CA / THỢ VẬN HÀNH" />
      </StationShell>
    );
  }
  const t = settledTotals(order);
  const words = capitalizeWords(t.grand);
  if (doc === "payment_request") {
    return (
      <StationShell title="THÔNG BÁO THANH TOÁN" order={order}>
        <div className="print-customer">
          <table>
            <tbody>
              <tr>
                <td className="lbl">Bên mua:</td>
                <td>
                  <b>{order.customer.name}</b>
                </td>
              </tr>
              <tr>
                <td className="lbl">Mã đơn hàng:</td>
                <td>
                  <b>{order.code}</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <table className="print-table">
          <thead>
            <tr>
              <th scope="col" className="print-stt">STT</th>
              <th scope="col">Nội Dung &amp; Quy Cách Sản Xuất</th>
              <th scope="col" className="print-dvt">ĐVT</th>
              <th scope="col">Số lượng</th>
              <th scope="col">
                Giá
                <br />
                Chưa VAT
              </th>
              <th scope="col">
                Thành Tiền
                <br />
                Chưa VAT
              </th>
            </tr>
          </thead>
          <tbody>
            {t.lines.map((l, i) => (
              <tr key={i}>
                <td className="print-stt">{i + 1}</td>
                <td>
                  <div className="print-spec" style={{ fontWeight: 700 }}>
                    {l.name}
                  </div>
                </td>
                <td className="print-dvt">{l.unit}</td>
                <td className="print-right">
                  <b>{fmtVND(l.qty)}</b>
                </td>
                <td className="print-right">
                  <b>{fmtVND(l.price)}</b>
                </td>
                <td className="print-right">
                  <b>{fmtVND(l.amount ?? 0)}</b>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
                Giá trị hàng thực tế
              </td>
              <td className="print-right">
                <b>{fmtVND(t.subtotal)}</b>
              </td>
            </tr>
            <tr>
              <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
                Thuế VAT {VAT_RATE_PERCENT}%
              </td>
              <td className="print-right">
                <b>{fmtVND(t.vat)}</b>
              </td>
            </tr>
            <tr className="print-total-row">
              <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
                Tổng cộng thanh toán
              </td>
              <td className="print-right print-total-red">
                <b>{fmtVND(t.grand)}</b>
              </td>
            </tr>
          </tfoot>
        </table>
        <div className="print-words">
          Bằng chữ: <i>{words} đồng.</i>
        </div>
        <div className="print-customer">
          <table>
            <tbody>
              <tr>
                <td className="lbl">Đã thu:</td>
                <td>
                  <>{fmtVND(order.orderPaid)} đ</>
                </td>
              </tr>
              <tr>
                <td className="lbl">Còn phải thu:</td>
                <td>
                  <b>{fmtVND(order.orderReceivable)} đ</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="print-payment">
          <div className="print-notes-title">
            <b style={{ textDecoration: "underline" }}>Thông tin chuyển khoản:</b>
          </div>
          <ul className="print-notes-list">
            <li>
              STK: <b>{BANK.account}</b> – <b>{BANK.bank}</b> ({BANK.branch})<br />
              Chủ TK: <b>{BANK.owner}</b>.
            </li>
          </ul>
        </div>
        <Signatures left="ĐẠI DIỆN KHÁCH HÀNG" right="KẾ TOÁN THANH TOÁN" />
      </StationShell>
    );
  }
  return (
    <StationShell title="BIÊN BẢN ĐỐI SOÁT CÔNG NỢ" order={order}>
      <div className="print-customer">
        <table>
          <tbody>
            <tr>
              <td className="lbl">Bên mua:</td>
              <td>
                <b>{order.customer.name}</b>
              </td>
            </tr>
            <tr>
              <td className="lbl">Mã đơn hàng:</td>
              <td>
                <b>{order.code}</b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <GoodsTable lines={t.lines} vatRatePercent={VAT_RATE_PERCENT} totals={t} />
      <div className="print-customer">
        <table>
          <tbody>
            <tr>
              <td className="lbl">Tổng tiền:</td>
              <td>
                <b>{fmtVND(t.grand)} đ</b> (đã gồm VAT)
              </td>
            </tr>
            <tr>
              <td className="lbl">Đã thu:</td>
              <td>
                <>{fmtVND(order.orderPaid)} đ</>
              </td>
            </tr>
            <tr>
              <td className="lbl">Còn phải thu:</td>
              <td>
                <b>{fmtVND(order.orderReceivable)} đ</b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Signatures left="ĐẠI DIỆN BÊN MUA" right="ĐẠI DIỆN BÊN BÁN" />
    </StationShell>
  );
};
