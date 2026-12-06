import {
  BANK,
  capitalizeWords,
  COMPANY,
  fmtVND,
  vatLabel,
  type PaymentLine,
} from "./print-model.ts";
import { formatDocumentDate } from "../date.ts";

export type PrintTotals = { subtotal: number; vat: number; grand: number };

export type GoodsLine = {
  name: string;
  specs: string[];
  unit: string;
  qty: number;
  price: number;
  amount?: number;
};

export const Watermark = () => (
  <div className="print-watermark">
    <img src="/brand/logo-vanphat-mark.svg" alt="" />
  </div>
);

export const Letterhead = () => (
  <table
    className="print-letterhead"
    style={{ borderBottom: "2px solid #0b66c3", marginBottom: 10 }}
  >
    <tbody>
      <tr>
        <td style={{ paddingBottom: 6 }}>
          <div className="print-company-name">{COMPANY.fullName}</div>
          <div className="print-company-info">
            <b>MST:</b> {COMPANY.taxId} &nbsp;•&nbsp; <b>Hotline:</b> {COMPANY.hotline}{" "}
            &nbsp;•&nbsp; <b>Website:</b> {COMPANY.web}
            <br />
            <b>Nhà máy:</b> {COMPANY.address}
          </div>
        </td>
        <td style={{ width: 130 }}>
          <img className="print-logo" src="/brand/logo-vanphat-mark.svg" alt={COMPANY.name} />
        </td>
      </tr>
    </tbody>
  </table>
);

export const GoodsTable = ({
  lines,
  vatRatePercent,
  totals,
}: {
  lines: GoodsLine[];
  vatRatePercent: number;
  totals: PrintTotals;
}) => (
  <>
    <table className="print-table">
      <colgroup>
        <col style={{ width: "5%" }} />
        <col style={{ width: "42%" }} />
        <col style={{ width: "8%" }} />
        <col style={{ width: "14%" }} />
        <col style={{ width: "14%" }} />
        <col style={{ width: "17%" }} />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="print-stt">STT</th>
          <th scope="col">Nội Dung &amp; Quy Cách Sản Xuất</th>
          <th scope="col" className="print-dvt">ĐVT</th>
          <th scope="col">
            Số Lượng
            <br />
            (Dự Kiến)
          </th>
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
        {lines.map((l, i) => (
          <tr key={i}>
            <td className="print-stt">{i + 1}</td>
            <td>
              <div className="print-spec" style={{ fontWeight: 700 }}>
                {l.name}
              </div>
              {l.specs.map((s, j) => (
                <div className="print-spec" key={j}>
                  {s}
                </div>
              ))}
            </td>
            <td className="print-dvt">{l.unit}</td>
            <td className="print-right">
              <b>{fmtVND(l.qty)}</b>
            </td>
            <td className="print-right">
              <b>{fmtVND(l.price)}</b>
            </td>
            <td className="print-right">
              <b>{fmtVND(l.amount ?? Math.round(l.qty * l.price))}</b>
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
            Tổng Chưa VAT
          </td>
          <td className="print-right">
            <b>{fmtVND(totals.subtotal)}</b>
          </td>
        </tr>
        <tr>
          <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
            {vatLabel(vatRatePercent)}
          </td>
          <td className="print-right">
            <b>{fmtVND(totals.vat)}</b>
          </td>
        </tr>
        <tr className="print-total-row">
          <td colSpan={5} style={{ textAlign: "right", fontWeight: "bold" }}>
            Tổng Cộng Thanh Toán
          </td>
          <td className="print-right print-total-red">
            <b>{fmtVND(totals.grand)}</b>
          </td>
        </tr>
      </tfoot>
    </table>
    <div className="print-words">
      Bằng chữ: <i>{capitalizeWords(totals.grand)} đồng.</i>
    </div>
  </>
);

export const NotesBlock = ({ title, notes }: { title: string; notes: readonly string[] }) => (
  <div className="print-notes">
    <div className="print-notes-title">{title}</div>
    <ul className="print-notes-list">
      {notes.map((n, i) => (
        <li key={i}>{n}</li>
      ))}
    </ul>
  </div>
);

export const PaymentBlock = ({ payments }: { payments: PaymentLine[] }) => (
  <div className="print-payment">
    <div className="print-notes-title">
      <b style={{ textDecoration: "underline" }}>Tiến độ &amp; Thông tin thanh toán:</b>
    </div>
    <ul className="print-notes-list">
      {payments.map((p, i) => (
        <li key={i}>
          <b>{p.label}:</b> {p.detail}
        </li>
      ))}
      <li>
        <b>Tài khoản thụ hưởng:</b> {BANK.account} – {BANK.bank} {BANK.branch}
        <br />
        <b>Tên người thụ hưởng:</b> {BANK.owner}.
      </li>
    </ul>
  </div>
);

export const ContractTermsList = ({ terms }: { terms: readonly string[] }) => (
  <div className="terms-box">
    <div className="terms-title">Điều khoản thực hiện hợp đồng</div>
    <ul>
      {terms.map((term, i) => {
        const sep = term.indexOf(":");
        const head = sep > 0 ? term.slice(0, sep) : term;
        const tail = sep > 0 ? term.slice(sep + 1).trim() : "";
        return (
          <li key={i}>
            <b>{head}:</b> {tail}
          </li>
        );
      })}
    </ul>
  </div>
);

export const DesignAppendix = ({
  title,
  docLabel,
  docCode,
  dateIso,
  imageUrl,
}: {
  title: string;
  docLabel: string;
  docCode: string;
  dateIso: string;
  imageUrl: string | null;
}) => {
  if (!imageUrl) return null;
  return (
    <div className="page-appendix">
      <div className="appendix-head">
        <h3>{title}</h3>
        <p>
          ({docLabel} <b>{docCode}</b> — Ngày: <b>{formatDocumentDate(dateIso)}</b>)
        </p>
      </div>
      <div className="design-preview-container">
        <img src={imageUrl} alt="Hình ảnh thiết kế duyệt mẫu" />
      </div>
    </div>
  );
};

export const Signatures = ({ left, right }: { left: string; right: string }) => (
  <div className="print-footer">
    <div className="print-signer">
      <div className="role">{left}</div>
      <div className="sub">(Ký, ghi rõ họ tên &amp; đóng dấu)</div>
    </div>
    <div className="print-signer">
      <div className="role">{right}</div>
      <div className="sub">(Ký, ghi rõ họ tên &amp; đóng dấu)</div>
    </div>
  </div>
);

export const SingleSignature = ({ org, role }: { org: string; role: string }) => (
  <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 14 }}>
    <tbody>
      <tr>
        <td style={{ border: "none" }}></td>
        <td style={{ border: "none", width: 240, textAlign: "center" }}>
          <div className="print-signer" style={{ width: "100%" }}>
            <div className="role">{org}</div>
            <div style={{ fontWeight: 700, marginTop: 3 }}>{role}</div>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
);
