"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { menuDoPerfil } from "../lib/menu.ts";
import type { ItemMenu } from "../lib/menu.ts";
import type { Usuario } from "../lib/tipos.ts";
import BotaoSair from "./BotaoSair";

const ID_MENU = "menu-lateral";
/** Igual ao @media do menu fixo no globals.css. */
const MENU_FIXO = "(min-width: 1024px)";

const ROTULO_PERFIL = { administrador: "Administrador", campo: "Campo/Operador" } as const;

export default function Shell({ versao, usuario = null, children }: { versao: string; usuario?: Usuario | null; children: ReactNode }) {
  const pathname = usePathname();
  const login = pathname === "/login";
  // Guarda em qual página o menu foi aberto: ao trocar de página ele já conta
  // como fechado, sem precisar de efeito para "fechar ao navegar".
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const menuRef = useRef<HTMLElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  // Ao alargar a janela até o menu fixo (mesmo ponto de quebra do globals.css), a gaveta
  // aberta deixa de existir: fecha o estado para não voltar aberta (e com aria-expanded
  // "true") quando a janela estreitar de novo.
  useEffect(() => {
    const largo = window.matchMedia(MENU_FIXO);
    function aoMudar(evento: MediaQueryListEvent) {
      if (evento.matches) setAbertoEm(null);
    }
    largo.addEventListener("change", aoMudar);
    return () => largo.removeEventListener("change", aoMudar);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    menuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        setAbertoEm(null);
        botaoRef.current?.focus();
      }
    }
    function aoTocarFora(evento: PointerEvent) {
      const alvo = evento.target as Node;
      if (menuRef.current?.contains(alvo) || botaoRef.current?.contains(alvo)) return;
      setAbertoEm(null);
    }
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("pointerdown", aoTocarFora);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("pointerdown", aoTocarFora);
    };
  }, [aberto]);

  // Tela de login (Parte 8): sem menu.
  if (login) return <main className="conteudo conteudo-login">{children}</main>;

  return (
    <div className="shell">
      <header className="barra-topo">
        <span className="marca">Fazenda Horizonte</span>
        <button
          ref={botaoRef}
          type="button"
          className="botao-menu"
          aria-expanded={aberto}
          aria-controls={ID_MENU}
          onClick={() => setAbertoEm(aberto ? null : pathname)}
        >
          {aberto ? "Fechar" : "Menu"}
        </button>
      </header>

      <nav id={ID_MENU} ref={menuRef} className="menu-lateral" data-aberto={aberto} aria-label="Menu principal">
        <span className="marca">Fazenda Horizonte</span>
        <ul className="menu-lista">
          {menuDoPerfil(usuario?.perfil ?? null).map((item) => (
            <ItemDoMenu key={item.href} item={item} pathname={pathname} aoNavegar={() => setAbertoEm(null)} />
          ))}
        </ul>
        {usuario ? (
          <div className="menu-usuario">
            <span className="menu-usuario-nome">{usuario.nome}</span>
            <span className="menu-usuario-perfil">{ROTULO_PERFIL[usuario.perfil]}</span>
            <BotaoSair />
          </div>
        ) : null}
        <p className="menu-rodape">{versao}</p>
      </nav>

      <main className="conteudo">{children}</main>
    </div>
  );
}

type PropsItem = { item: ItemMenu; pathname: string; aoNavegar: () => void };

function ItemDoMenu({ item, pathname, aoNavegar }: PropsItem) {
  if (item.filhos) {
    // Grupo sempre aberto: só título, sem link nem botão.
    const idGrupo = `grupo-${item.href.slice(1)}`;
    return (
      <li>
        <span className="menu-grupo" id={idGrupo}>
          {item.rotulo}
        </span>
        <ul className="menu-sublista" aria-labelledby={idGrupo}>
          {item.filhos.map((filho) => (
            <ItemDoMenu key={filho.href} item={filho} pathname={pathname} aoNavegar={aoNavegar} />
          ))}
        </ul>
      </li>
    );
  }
  return (
    <li>
      {/* Fecha a gaveta também quando o link é da própria página (o endereço não muda). */}
      <Link
        href={item.href}
        className="menu-link"
        aria-current={pathname === item.href ? "page" : undefined}
        onClick={aoNavegar}
      >
        {item.rotulo}
      </Link>
    </li>
  );
}
