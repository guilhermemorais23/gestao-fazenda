import type { Metadata } from "next";
import type { ReactNode } from "react";
import pacote from "../package.json";
import { rotuloVersao } from "../lib/menu.ts";
import Shell from "../components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fazenda Horizonte — Demo",
  description: "Demonstração do sistema de gestão da Fazenda Horizonte (dados fictícios).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // A versão é lida aqui (servidor) e só o texto vai para o navegador.
  return (
    <html lang="pt-BR">
      <body>
        <Shell versao={rotuloVersao(pacote.version)}>{children}</Shell>
      </body>
    </html>
  );
}
