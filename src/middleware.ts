import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifySession } from "@/lib/admin-auth";

// NOTE: this middleware is a first gate for the admin PAGES only. The real
// enforcement lives server-side in each /api/admin/* route (requireAdmin) and
// the password check in /api/admin/auth — so a bypass of this layer alone does
// not expose data or actions. Verification uses the signed-token key from the
// environment; the password itself is never referenced here.

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    const session = req.cookies.get(ADMIN_COOKIE)?.value;

    // Fully authenticated (password + 2FA) → allow through.
    if (await verifySession(session, "admin_ok")) {
      return NextResponse.next();
    }
    // Password OK but 2FA still pending → back to login for the 2FA step.
    if (await verifySession(session, "pwd_pending")) {
      const url = new URL("/admin/login", req.url);
      url.searchParams.set("step", "2fa");
      return NextResponse.redirect(url);
    }
    // No / invalid / expired session → login.
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
