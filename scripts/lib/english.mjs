import path from "node:path";
import { readLabelRows } from "./markdown.mjs";

const root = path.resolve(import.meta.dirname, "..", "..");

export const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
export const NAMES = ["Bao Bì Vạn Phát", "Bao bì Vạn Phát", "Vạn Phát", "Thanh Tùng", "Tuệ Nhi", "Thông tư"];

const labels = [...new Set(readLabelRows(path.join(root, "docs/business/glossary.md")).map((row) => row.text.normalize("NFC")))]
  .filter((text) => VIETNAMESE.test(text))
  .concat(NAMES)
  .sort((left, right) => right.length - left.length);

export function stray(line, code = false) {
  if (!VIETNAMESE.test(line)) return null;
  let rest = line.normalize("NFC").replace(/`[^`]*`/g, "").replace(/"(?:[^"\\]|\\.)*"/g, "").replace(/'(?:[^'\\]|\\.)*'/g, "");
  if (code) rest = rest.replace(/\/(?:[^/\\\n]|\\.)+\/[a-z]*/g, "");
  for (const label of labels) rest = rest.split(label).join("");
  return VIETNAMESE.test(rest) ? rest.trim() : null;
}
