import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import crypto from "crypto";

const cookieName = "yep_session";
const secret = process.env.AUTH_SECRET || process.env.MONGODB_URI || "dev-secret";

function signPayload(payload: string) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function isValidSession(token?: string): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  if (signPayload(payload) !== signature) return false;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return !!user && typeof user === "object" && !!user.role;
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(cookieName)?.value;
  const isAuthenticated = isValidSession(token);

  if (!isAuthenticated && pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthenticated && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$).*)",
  ],
};
