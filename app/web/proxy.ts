import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hostPermitido, lerHostsExtras } from "./lib/hosts.ts";

// Parte 8: sem cookie de sessão, qualquer tela leva ao login (a API confere a sessão de verdade).
// E o site só responde nos hosts locais e nos de FAZENDA_HOSTS (Parte 10), proteção contra
// DNS rebinding como na API. FAZENDA_HOSTS é lido a cada pedido: vale o ambiente do servidor, não o do build.
export function proxy(request: NextRequest) {
  if (!hostPermitido(request.headers.get("host"), lerHostsExtras(process.env))) {
    return new NextResponse("Host não permitido.", { status: 421 });
  }
  const { pathname, search } = request.nextUrl;
  // robots.txt (Parte 10) sai sem login, para o buscador ler o "não indexar".
  if (pathname.startsWith("/api/") || pathname === "/login" || pathname === "/robots.txt") return NextResponse.next();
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
