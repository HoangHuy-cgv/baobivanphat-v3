import { CODE_TIME_ZONE } from "../model/code.ts";

const DATE_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: CODE_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((entry) => entry.type === type)?.value ?? "";
}

export function formatSmartDate(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  const parts = DATE_PARTS.formatToParts(at);
  const day = part(parts, "day");
  const month = part(parts, "month");
  const year = part(parts, "year");
  if (year === part(DATE_PARTS.formatToParts(now), "year")) return `${day}/${month}`;
  return `${day}/${month}/${year}`;
}
