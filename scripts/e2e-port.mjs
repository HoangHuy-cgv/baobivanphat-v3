const RESERVED_PORTS = [5173];

export function portOffset(runId) {
  const value = Number(runId);
  if (!Number.isInteger(value) || value <= 0) return 0;
  return (value % 100) * 20;
}

export function isPortTaken(text) {
  return /EADDRINUSE|already in use/i.test(String(text));
}

export async function pickPort(start, isFree, limit = 20) {
  for (let port = start; port < start + limit; port += 1) {
    if (RESERVED_PORTS.includes(port)) continue;
    if (await isFree(port)) return port;
  }
  throw new Error(`no free port from ${start} to ${start + limit - 1}`);
}
