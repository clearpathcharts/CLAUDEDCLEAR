export function readSymbol(request: Request): string | null {
  const symbol = new URL(request.url).searchParams.get("symbol")?.trim().toUpperCase();
  if (!symbol || !/^[A-Z0-9][A-Z0-9./:=_^-]{0,31}$/.test(symbol)) return null;
  return symbol;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}
