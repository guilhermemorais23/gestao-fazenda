import type { Metadata } from "next";
import type { ReactNode } from "react";
import pacote from "../package.json";
import { rotuloVersao } from "../lib/menu.ts";
import Shell from "../components/Shell";
import { buscarSessao, contarAlertasNovos } from "../lib/api.ts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fazenda Horizonte — Demo",
  description: "Demonstração do sistema de gestão da Fazenda Horizonte (dados fictícios).",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // A versão é lida aqui (servidor) e só o texto vai para o navegador.
  // Parte 8: quem está logado define o menu (o Campo não vê as telas de dinheiro).
  // O sino do cabeçalho ganha o ponto quando há alertas novos.
  const [sessao, alertasNovos] = await Promise.all([buscarSessao(), contarAlertasNovos()]);
  return (
    <html lang="pt-BR">
      {/* data-perfil: os botões de cadastro (.so-admin) somem para quem não é administrador (B3). */}
      <body data-perfil={sessao?.login ? sessao.usuario.perfil : undefined}>
        <Shell versao={rotuloVersao(pacote.version)} usuario={sessao?.usuario ?? null} alertasNovos={alertasNovos}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
