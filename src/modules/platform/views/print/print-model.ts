export type PaymentLine = { label: string; detail: string };

export const COMPANY = {
  name: "CÔNG TY TNHH TM SX BAO BÌ VẠN PHÁT",
  fullName: "CÔNG TY TNHH SẢN XUẤT THƯƠNG MẠI BAO BÌ VẠN PHÁT",
  address: "336 Đoàn Nguyễn Tuấn, Xã Hưng Long, TP. Hồ Chí Minh",
  hotline: "0941.201.949",
  phone2: "02836.206.746",
  web: "baobivanphat.com",
  taxId: "0314587660",
  repName: "DOÃN THỊ TƯỜNG LAM",
  repRole: "Giám Đốc",
} as const;

export const BANK = {
  account: "060158384267",
  bank: "Sacombank",
  branch: "CN Bình Chánh, TP.HCM",
  owner: COMPANY.name,
} as const;

export const VAT_RATE_PERCENT = 8;

export const fmtVND = (n: number): string => Math.round(n).toLocaleString("vi-VN");

export const vatLabel = (ratePercent: number): string => `VAT ${ratePercent}%`;

export const NOTES_CUSTOM = [
  "Sản xuất từ đầu: khắc trục in ống đồng theo số màu của file thiết kế (dùng bao nhiêu màu tính bấy nhiêu cây trục), ghép màng, chia cuộn, cắt túi.",
  "Số lượng trục in bằng số màu của file thiết kế (dùng bao nhiêu màu tính bấy nhiêu cây trục); khắc trục 05 – 07 ngày làm việc kể từ ngày duyệt file.",
  "Độ chuẩn màu in đạt từ 8/10 trở lên so với file duyệt hoặc mẫu thực tế.",
  "Dung sai sản xuất giao vượt tối đa +20% theo quy chuẩn ngành bao bì màng ghép phức hợp; tính tiền theo số lượng thực xuất (thực giao – thực thu).",
  "Giao hàng 17 – 22 ngày làm việc (17–22 ngày) kể từ ngày hoàn tất trục in và duyệt mẫu (trừ Chủ nhật, ngày lễ).",
  "Quý khách chịu trách nhiệm pháp lý về bản quyền và tính hợp pháp sản phẩm.",
  "Nhận hàng trong 05 ngày kể từ thông báo; lưu kho miễn phí 30 ngày, quá hạn Bên bán tự xử lý, không hoàn cọc.",
] as const;

export const NOTES_READY_MADE = [
  "Hàng có sẵn: phôi nền in trục sẵn, thương hiệu in lụa theo mẫu duyệt.",
  "Độ chuẩn màu in đạt từ 8/10 trở lên so với file duyệt mẫu (phôi nền in trục, thương hiệu in lụa).",
  "Đơn hàng không áp dụng dung sai; số lượng thực xuất = số lượng đặt hàng.",
  "Giao hàng 06 – 08 ngày làm việc (6–8 ngày làm việc) kể từ ngày duyệt mẫu (trừ T7, Chủ nhật, ngày lễ).",
  "Mọi thay đổi sau khi duyệt file, Quý khách chịu 100% chi phí phát sinh.",
  "Quý khách chịu trách nhiệm pháp lý về tính hợp pháp của sản phẩm.",
  "Hỗ trợ lưu kho 09 ngày; quá hạn Vạn Phát toàn quyền xử lý, không hoàn cọc.",
] as const;

export const CONTRACT_TERMS: readonly string[] = [
  "Tiêu chuẩn & Dung sai: Hàng mới 100%, độ chuẩn màu in đạt từ 8/10 trở lên so với file duyệt hoặc mẫu thực tế. Dung sai sản xuất giao vượt tối đa +20% theo quy chuẩn ngành bao bì màng ghép phức hợp, quyết toán theo số lượng thực xuất (thực giao – thực thu).",
  "Thời gian & Giao nhận: Khắc trục in 05 – 07 ngày làm việc; sản xuất và giao hàng 17 – 22 ngày làm việc kể từ ngày hoàn tất trục in và duyệt mẫu (trừ Chủ nhật, ngày lễ). Giao tại địa chỉ Bên B đăng ký.",
  "Tiến độ thanh toán: Đợt 1 cọc 50% tiền hàng + 100% tiền trục in ngay khi ký hợp đồng và duyệt file in; Đợt 2 tất toán 50% còn lại trước khi đóng vòi (đối với túi có vòi) hoặc trước khi Bên A xuất kho giao hàng.",
  "Tài khoản thụ hưởng: 060158384267 – Sacombank CN Bình Chánh, TP.HCM. Tên người thụ hưởng: CÔNG TY TNHH TM SX BAO BÌ VẠN PHÁT.",
  "Bản quyền & Hiệu lực: Bên B cam kết chịu trách nhiệm pháp lý 100% về nhãn hiệu và bản quyền in ấn. Hợp đồng lập thành 02 bản có giá trị pháp lý như nhau, có hiệu lực kể từ ngày ký.",
] as const;

export const CONTRACT_TERMS_READY_MADE: readonly string[] = [
  "Tiêu chuẩn & Dung sai: Hàng có sẵn, phôi nền in trục sẵn, thương hiệu in lụa theo mẫu duyệt; độ chuẩn màu in đạt từ 8/10 trở lên so với file duyệt mẫu (phôi nền in trục, thương hiệu in lụa). Đơn hàng không áp dụng dung sai; số lượng thực xuất = số lượng đặt hàng.",
  "Thời gian & Giao nhận: Giao hàng 06 – 08 ngày làm việc kể từ ngày duyệt mẫu (trừ T7, Chủ nhật, ngày lễ). Giao tại địa chỉ Bên B đăng ký.",
  "Tiến độ thanh toán: Đợt 1 cọc 50% tiền hàng ngay khi duyệt mẫu; Đợt 2 tất toán 50% còn lại trước khi đóng vòi (đối với túi có vòi) hoặc trước khi Bên A xuất kho giao hàng.",
  "Tài khoản thụ hưởng: 060158384267 – Sacombank CN Bình Chánh, TP.HCM. Tên người thụ hưởng: CÔNG TY TNHH TM SX BAO BÌ VẠN PHÁT.",
  "Bản quyền & Hiệu lực: Bên B cam kết chịu trách nhiệm pháp lý 100% về nhãn hiệu và bản quyền in ấn. Hợp đồng lập thành 02 bản có giá trị pháp lý như nhau, có hiệu lực kể từ ngày ký.",
] as const;

const withVat = (subtotal: number, ratePercent: number): number =>
  Math.round(subtotal * (1 + ratePercent / 100));

export const readyMadePayments = (subtotal: number, ratePercent: number): PaymentLine[] => {
  const half = withVat(subtotal, ratePercent) / 2;
  return [
    {
      label: "Đợt 1 (Đặt cọc)",
      detail: `Thanh toán 50% tiền hàng (${fmtVND(half)} VNĐ) ngay sau khi duyệt mẫu để tiến hành sản xuất.`,
    },
    {
      label: "Đợt 2 (Tất toán)",
      detail: `Thanh toán 50% còn lại (${fmtVND(half)} VNĐ) trước khi đóng vòi hoặc xuất kho giao hàng.`,
    },
  ];
};

export const customPayments = (
  bagSubtotal: number,
  shaftSubtotal: number,
  ratePercent: number,
): PaymentLine[] => {
  const halfBag = withVat(bagSubtotal, ratePercent) / 2;
  const fullShaft = withVat(shaftSubtotal, ratePercent);
  return [
    {
      label: "Đợt 1 (Đặt cọc)",
      detail:
        `Thanh toán 50% tiền hàng (${fmtVND(halfBag)} VNĐ)` +
        (shaftSubtotal > 0 ? ` và 100% tiền trục (${fmtVND(fullShaft)} VNĐ)` : "") +
        " ngay sau khi duyệt file để làm trục và sản xuất.",
    },
    {
      label: "Đợt 2 (Tất toán)",
      detail: `Thanh toán 50% còn lại (${fmtVND(halfBag)} VNĐ) trước khi xuất kho (hoặc đóng vòi với túi có vòi).`,
    },
  ];
};

const VN_DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

const readTens = (t: number, u: number): string => {
  if (t === 0) return VN_DIGITS[u] ?? "";
  if (t === 1) {
    if (u === 0) return "mười";
    if (u === 5) return "mười lăm";
    return `mười ${VN_DIGITS[u]}`;
  }
  const stem = `${VN_DIGITS[t]} mươi`;
  if (u === 0) return stem;
  if (u === 1) return `${stem} mốt`;
  if (u === 5) return `${stem} lăm`;
  return `${stem} ${VN_DIGITS[u]}`;
};

const readHundreds = (n: number): string => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const t = Math.floor(rest / 10);
  const u = rest % 10;
  if (h === 0) return readTens(t, u);
  const stem = `${VN_DIGITS[h]} trăm`;
  if (rest === 0) return stem;
  if (t === 0) return `${stem} lẻ ${VN_DIGITS[u]}`;
  return `${stem} ${readTens(t, u)}`;
};

const VN_SCALES = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ", "tỷ tỷ"];

const readFullGroup = (n: number): string => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h === 0) {
    if (rest === 0) return "không trăm";
    const t = Math.floor(rest / 10);
    const u = rest % 10;
    if (t === 0) return `không trăm lẻ ${VN_DIGITS[u]}`;
    return `không trăm ${readTens(t, u)}`;
  }
  return readHundreds(n);
};

export const numberToVietnameseWords = (amount: number): string => {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return "không";
  const groups: number[] = [];
  let rest = n;
  while (rest > 0) {
    groups.push(rest % 1000);
    rest = Math.floor(rest / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0 || g === undefined) continue;
    let chunk = parts.length === 0 || i === 0 ? readHundreds(g) : readFullGroup(g);
    if (i === 0 && parts.length > 0 && g < 10) chunk = `lẻ ${chunk}`;
    const scale = VN_SCALES[i] ?? "";
    parts.push(scale ? `${chunk} ${scale}` : chunk);
  }
  return parts.join(" ");
}

export const capitalizeWords = (amount: number): string => {
  const w = numberToVietnameseWords(amount);
  return w.charAt(0).toUpperCase() + w.slice(1);
};
