import { NextResponse, type NextRequest } from "next/server";
import { resolveSessionSecret, SESSION_COOKIE, verifySession } from "@/lib/session-token";

/**
 * Access gate for the studio pages. API routes enforce the session themselves
 * (returning 401 JSON); this only redirects signed-out visitors to /login.
 */
export async function proxy(request: NextRequest) {
  const secret = await resolveSessionSecret();
  const ok = secret ? await verifySession(request.cookies.get(SESSION_COOKIE)?.value, secret) : null;
  if (ok) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/setup", "/studio", "/concept"],
};
