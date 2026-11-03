export const LOCKOUT_THRESHOLD = 5;

export type Outcome = "success" | "wrong_password" | "account_locked";

// roles.md §5: a locked account refuses the correct password too, so a refusal
// row on top keeps the account locked instead of resetting the count.
export function isLocked(outcomesNewestFirst: readonly Outcome[]): boolean {
  if (outcomesNewestFirst[0] === "account_locked") return true;
  let consecutive = 0;
  for (const outcome of outcomesNewestFirst) {
    if (outcome !== "wrong_password") break;
    consecutive += 1;
    if (consecutive >= LOCKOUT_THRESHOLD) return true;
  }
  return false;
}
