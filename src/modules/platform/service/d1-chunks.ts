export const D1_MAX_IN_PARAMS = 100;

export function dedupeIds(values: readonly string[]): string[] {
  return [...new Set(values.filter((id) => id !== ""))];
}

export function chunkIds(values: readonly string[], size: number = D1_MAX_IN_PARAMS): string[][] {
  const chunks: string[][] = [];
  for (let start = 0; start < values.length; start += size) {
    chunks.push(values.slice(start, start + size));
  }
  return chunks;
}

export async function selectInChunks<T>(
  ids: readonly string[],
  load: (chunk: string[]) => Promise<readonly T[]>,
): Promise<T[]> {
  const unique = dedupeIds(ids);
  if (unique.length === 0) return [];
  const out: T[] = [];
  for (const chunk of chunkIds(unique)) {
    out.push(...(await load(chunk)));
  }
  return out;
}

export async function queryInChunks<T>(
  ids: readonly string[],
  query: (marks: string, chunk: string[]) => Promise<readonly T[]>,
): Promise<T[]> {
  return selectInChunks(ids, async (chunk) => query(chunk.map(() => "?").join(","), chunk));
}
