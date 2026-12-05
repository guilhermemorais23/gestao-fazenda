"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { grupoAtivo, linkAtivo, menuDoPerfil } from "../lib/menu.ts";
import type { ItemMenu } from "../lib/menu.ts";
import type { ModoFazenda, Usuario } from "../lib/tipos.ts";
import Icone from "./Icone";
import BuscaGlobal from "./shell/BuscaGlobal";
import MenuUsuario from "./shell/MenuUsuario";
import ChaveModo from "./shell/ChaveModo";
import FaixaDemo from "./shell/FaixaDemo";
import PerguntaNome from "./shell/PerguntaNome";
import { PerfilTela } from "../lib/perfilTela.tsx";
import "./shell/modo.css";

const ID_MENU = "menu-lateral";
/** Igual ao @media do menu fixo no globals.css. */
const MENU_FIXO = "(min-width: 1024px)";

// Largura da janela sem efeito nem setState: o React assina o matchMedia.
function assinarLargura(avisar: () => void) {
  const m = window.matchMedia(MENU_FIXO);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
}
const larguraAgora = () => window.matchMedia(MENU_FIXO).matches;
const larguraNoServidor = () => true;

type Props = { versao: string; usuario?: Usuario | null; alertasNovos?: number | null; modo?: ModoFazenda; children: ReactNode };

// Moldura do app (visual da imagem aprovada): barra lateral verde-escura com grupos que abrem e
// fecham, cartão de ajuda e versão embaixo; cabeçalho branco com ☰, busca (Ctrl+K), sino e o
// menu do usuário. No PC o ☰ recolhe a barra (só ícones); abaixo de 1024 px ela vira gaveta.
// Parte 11: chave "Modo demonstração" fixa na barra (com sessão) e faixa amarela na demonstração.
export default function Shell({ versao, usuario = null, alertasNovos = null, modo = "cliente", children }: Props) {
  const pathname = usePathname();
  const login = pathname === "/login";
  const largo = useSyncExternalStore(assinarLargura, larguraAgora, larguraNoServidor);
  // Guarda em qual página a gaveta foi aberta: ao trocar de página ela já conta como fechada,
  // e no PC (menu fixo) ela nunca está "aberta".
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = !largo && abertoEm === pathname;
  const [recolhidoPc, setRecolhidoPc] = useState(false);
  const recolhido = largo && recolhidoPc;
  // Grupos abertos/fechados à mão; sem escolha, abre o grupo da página atual.
  const [grupos, setGrupos] = useState<Record<string, boolean>>({});
  const menuRef = useRef<HTMLElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();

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

  const itens = menuDoPerfil(usuario?.perfil ?? null);
  const fecharGaveta = () => setAbertoEm(null);

  function alternarMenu() {
    if (largo) setRecolhidoPc((r) => !r);
    else setAbertoEm(aberto ? null : pathname);
  }

  function alternarGrupo(item: ItemMenu) {
    const atual = grupos[item.rotulo] ?? grupoAtivo(item, pathname);
    // Recolhido (só ícones): tocar no grupo abre a barra com o grupo aberto.
    if (recolhido) {
      setRecolhidoPc(false);
      setGrupos((g) => ({ ...g, [item.rotulo]: true }));
      return;
    }
    setGrupos((g) => ({ ...g, [item.rotulo]: !atual }));
  }

  const rotuloBotao = largo ? (recolhido ? "Expandir o menu" : "Recolher o menu") : aberto ? "Fechar o menu" : "Abrir o menu";

  return (
    <div className="shell" data-recolhido={recolhido || undefined}>
      <nav id={ID_MENU} ref={menuRef} className="menu-lateral" data-aberto={aberto} aria-label="Menu principal">
        <div className="menu-marca">
          <Link href="/" className="menu-marca-link" onClick={fecharGaveta}>
            <span className="menu-logo">
              <Icone nome="colinas" tamanho={40} />
            </span>
            <span className="menu-texto menu-marca-texto">
              <span>Fazenda</span> <span>Horizonte</span>
            </span>
          </Link>
          {aberto ? (
            <button type="button" className="botao-icone menu-fechar" aria-label="Fechar o menu" onClick={() => { fecharGaveta(); botaoRef.current?.focus(); }}>
              <Icone nome="fechar" />
            </button>
          ) : null}
        </div>

        <ul className="menu-lista">
          {itens.map((item) =>
            item.filhos ? (
              <ItemGrupo
                key={item.rotulo}
                item={item}
                pathname={pathname}
                aberto={!recolhido && (grupos[item.rotulo] ?? grupoAtivo(item, pathname))}
                aoAlternar={() => alternarGrupo(item)}
                aoNavegar={fecharGaveta}
              />
            ) : (
              <li key={item.href}>
                {/* Fecha a gaveta também quando o link é da própria página (o endereço não muda). */}
                <Link href={item.href} className="menu-link" title={recolhido ? item.rotulo : undefined} aria-current={linkAtivo(item.href, pathname) ? "page" : undefined} onClick={fecharGaveta}>
                  {item.icone ? <Icone nome={item.icone} /> : null}
                  <span className="menu-texto">{item.rotulo}</span>
                </Link>
              </li>
            ),
          )}
        </ul>

        {usuario ? <ChaveModo modo={modo} recolhido={recolhido} /> : null}

        <div className="menu-ajuda">
          <span className="menu-ajuda-icone">
            <Icone nome="suporte" tamanho={24} />
          </span>
          <p className="menu-ajuda-titulo">Precisa de ajuda?</p>
          <p className="menu-ajuda-texto">Acesse a documentação ou fale com o suporte.</p>
          <Link href="/ajuda" className="menu-ajuda-botao" title={recolhido ? "Ajuda e suporte" : undefined} onClick={fecharGaveta}>
            <Icone nome="ajuda" tamanho={20} className="menu-ajuda-botao-icone" />
            <span className="menu-texto">Suporte</span>
          </Link>
        </div>
        <p className="menu-rodape">
          <span className="menu-texto">
            {versao}
          </span>
        </p>
      </nav>

      <div className="shell-principal">
        <header className="barra-topo">
          <button ref={botaoRef} type="button" className="botao-icone botao-menu" aria-expanded={largo ? !recolhido : aberto} aria-controls={ID_MENU} aria-label={rotuloBotao} title={rotuloBotao} onClick={alternarMenu}>
            <Icone nome="menu" tamanho={22} />
          </button>
          <BuscaGlobal />
          <div className="barra-topo-acoes">
            <Link href="/alertas" className="botao-icone sino" aria-label={alertasNovos ? `Alertas: ${alertasNovos} ${alertasNovos === 1 ? "novo" : "novos"}` : "Alertas"} title="Alertas">
              <Icone nome="sino" tamanho={22} />
              {alertasNovos ? <span className="sino-ponto" aria-hidden="true" /> : null}
            </Link>
            {usuario ? <MenuUsuario usuario={usuario} versao={versao} /> : null}
          </div>
        </header>
        {usuario && modo === "demo" ? <FaixaDemo /> : null}
        {usuario ? <PerguntaNome key={usuario.login} usuario={usuario} modo={modo} /> : null}
        <PerfilTela.Provider value={usuario?.perfil ?? null}>
          <main className="conteudo">{children}</main>
        </PerfilTela.Provider>
      </div>
    </div>
  );
}

type PropsGrupo = { item: ItemMenu; pathname: string; aberto: boolean; aoAlternar: () => void; aoNavegar: () => void };

function ItemGrupo({ item, pathname, aberto, aoAlternar, aoNavegar }: PropsGrupo) {
  const idLista = `grupo-${item.rotulo.normalize("NFD").replace(/[^\w]/g, "").toLowerCase()}`;
  const ativo = grupoAtivo(item, pathname);
  return (
    <li>
      <button type="button" className="menu-link menu-grupo" aria-expanded={aberto} aria-controls={idLista} data-ativo={ativo || undefined} title={item.rotulo} onClick={aoAlternar}>
        {item.icone ? <Icone nome={item.icone} /> : null}
        <span className="menu-texto">{item.rotulo}</span>
        <Icone nome="seta-baixo" tamanho={16} className="menu-seta" />
      </button>
      <ul id={idLista} className="menu-sublista" hidden={!aberto}>
        {item.filhos!.map((filho) => (
          <li key={filho.href}>
            <Link href={filho.href} className="menu-link menu-sublink" aria-current={linkAtivo(filho.href, pathname) ? "page" : undefined} onClick={aoNavegar}>
              {filho.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}
