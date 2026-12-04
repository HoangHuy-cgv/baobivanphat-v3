import { LABELS } from "./barrel.ts";
export function code(ns: string, key: string): string {
  return (LABELS as Record<string, Record<string, string>>)[ns][key];
}
