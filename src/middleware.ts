import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "tidegrove_session";

const PUBLIC_EXACT_PATHS = new Set([
  "/story",
  "/login",
  "/register",
  "/manifest.json",
  "/apple-touch-icon.png",
  "/favicon.ico",
]);

const PUBLIC_PREFIXES = ["/story/", "/login/", "/register/", "/api/", "/_next/", "/art/", "/icon-"];

function isAuthRequired(): boolean {
  // A hosted game must never fall back to the shared local garden.
  if (process.env.VERCEL === "1") return true;
  if (process.env.TIDEGROVE_BETA_KEY !== undefined) return true;
  if (process.env.TIDEGROVE_AUTH_MODE === "local_open") return false;
  if (process.env.TIDEGROVE_AUTH_MODE === "required") return true;
  return Boolean(process.env.DATABASE_URL?.trim());
}

function isPublicPath(pathname: string): boolean {
  if (pathname === "/api") return true;
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function middleware(req: NextRequest) {
  if (!isAuthRequired()) {
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (sessionToken) {
    return NextResponse.next();
  }

  const nextParams = new URLSearchParams(req.nextUrl.searchParams);
  nextParams.delete("_rsc");
  const cleanSearch = nextParams.toString();
  const target = cleanSearch ? `${pathname}?${cleanSearch}` : pathname;

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", target);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!api/|_next/|art/|manifest\\.json$|icon-|apple-touch-icon\\.png$|favicon\\.ico$).*)",
  ],
};
