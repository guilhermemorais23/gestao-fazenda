"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { iniciais, nomeSemNota } from "../../lib/menu.ts";
import type { Usuario } from "../../lib/tipos.ts";
import { EVENTO_TROCAR_NOME } from "../../lib/nomeUsuario.ts";
import BotaoSair from "../BotaoSair";
import Icone from "../Icone";

const ROTULO_PERFIL = { administrador: "Administrador", campo: "Campo" } as const;
const ID = "menu-usuario";

// Avatar com as iniciais, nome e perfil; o ⌄ abre Configurações, Ajuda, a versão e Sair.
export default function MenuUsuario({ usuario, versao }: { usuario: Usuario; versao: string }) {
  const pathname = usePathname();
  // Aberto só na página em que foi aberto: navegar já fecha, sem efeito.
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const caixaRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAbertoEm(null);
        botaoRef.current?.focus();
      }
    }
    function aoTocarFora(e: PointerEvent) {
      if (!caixaRef.current?.contains(e.target as Node)) setAbertoEm(null);
    }
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("pointerdown", aoTocarFora);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("pointerdown", aoTocarFora);
    };
  }, [aberto]);

  const nome = nomeSemNota(usuario.nome) || usuario.login;
  return (
    <div className="usuario" ref={caixaRef}>
      <button ref={botaoRef} type="button" className="usuario-botao" aria-expanded={aberto} aria-controls={ID} onClick={() => setAbertoEm(aberto ? null : pathname)}>
        <span className="avatar" aria-hidden="true">
          {iniciais(usuario.nome)}
        </span>
        <span className="usuario-textos">
          <span className="usuario-nome">{nome}</span>
          <span className="usuario-perfil">{ROTULO_PERFIL[usuario.perfil]}</span>
        </span>
        <Icone nome="seta-baixo" tamanho={16} className="usuario-seta" />
        <span className="sr-only">: menu da conta</span>
      </button>
      <div id={ID} className="usuario-menu" hidden={!aberto}>
        <p className="usuario-menu-quem">
          <strong>{nome}</strong>
          <span>{ROTULO_PERFIL[usuario.perfil]}</span>
        </p>
        <ul>
          <li>
            <button
              type="button"
              className="usuario-menu-link"
              onClick={() => {
                setAbertoEm(null);
                window.dispatchEvent(new Event(EVENTO_TROCAR_NOME));
              }}
            >
              <Icone nome="lapis" tamanho={18} />
              Trocar meu nome
            </button>
          </li>
          <li>
            <Link href="/configuracoes" className="usuario-menu-link">
              <Icone nome="configuracoes" tamanho={18} />
              Configurações
            </Link>
          </li>
          <li>
            <Link href="/ajuda" className="usuario-menu-link">
              <Icone nome="ajuda" tamanho={18} />
              Ajuda e suporte
            </Link>
          </li>
        </ul>
        <p className="usuario-menu-versao">{versao}</p>
        <BotaoSair />
      </div>
    </div>
  );
}
