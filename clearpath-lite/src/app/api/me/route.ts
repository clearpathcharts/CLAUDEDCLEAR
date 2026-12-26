import { CLEARPATH_LIVE_ORIGIN } from "@/lib/clearpathLive";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const headers = { "cache-control": "private, no-store" };
  const session = request.cookies.get("cpt.sid")?.value;
  if (!session) return Response.json({ accountId: null }, { headers });
  try {
    const res = await fetch(`${CLEARPATH_LIVE_ORIGIN}/api/auth/private/me`, {
      cache: "no-store",
      headers: { accept: "application/json", cookie: `cpt.sid=${session}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return Response.json({ accountId: null }, { headers });
    const data = await res.json();
    const uid = data?.user?.uid;
    return Response.json({ accountId: typeof uid === "string" && uid ? uid : null }, { headers });
  } catch {
    return Response.json({ accountId: null }, { headers });
  }
}
