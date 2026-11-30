import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Parte 8: sem cookie de sessão, qualquer tela leva ao login (a API confere a sessão de verdade).
// E o site só responde em endereço local (proteção contra DNS rebinding, como a API).
const HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

function hostLocal(host: string | null): boolean {
  if (!host || host.length > 100) return false;
  const m = /^(\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i.exec(host.trim());
  return Boolean(m) && HOSTS.has(m![1].toLowerCase());
}

export function proxy(request: NextRequest) {
  if (!hostLocal(request.headers.get("host"))) {
    return new NextResponse("Host não permitido: a demo só responde em 127.0.0.1/localhost.", { status: 421 });
  }
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/") || pathname === "/login") return NextResponse.next();
  if (!request.cookies.get("fazenda_sessao")?.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?volta=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
