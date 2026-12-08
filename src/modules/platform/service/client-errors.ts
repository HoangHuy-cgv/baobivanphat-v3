import { jsonResponse } from "../route.ts";
import {
  buildClientErrorLog,
  parseClientErrorReport,
} from "../model/error-log.ts";

const MAX_CLIENT_BODY_BYTES = 8192;

function requestIdOf(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  if (incoming) return incoming.slice(0, 100);
  try {
    return crypto.randomUUID();
  } catch {
    return String(Date.now());
  }
}

export async function handleClientError(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    const text = await request.text();
    if (text.length === 0 || text.length > MAX_CLIENT_BODY_BYTES) {
      return jsonResponse({ ok: true }, 200);
    }
    body = JSON.parse(text) as unknown;
  } catch {
    return jsonResponse({ ok: true }, 200);
  }
  const report = parseClientErrorReport(body);
  if (report === null) return jsonResponse({ ok: true }, 200);
  console.error(
    JSON.stringify(
      buildClientErrorLog({ report, requestId: requestIdOf(request) }),
    ),
  );
  return jsonResponse({ ok: true }, 200);
}
