export function parts(at: Date): string {
  return `${at.getDate()}/${at.getMonth() + 1}/${at.getFullYear()}`;
}
