"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

// "← Voltar" das telas do menu: volta para a tela anterior do histórico. Aberta direto
// (link colado, aba nova), sem tela anterior, leva ao Dashboard.
export default function BotaoVoltar({ href = "/", rotulo = "Voltar" }: { href?: string; rotulo?: string }) {
  const router = useRouter();
  return (
    <p className="linha-voltar">
      <Link
        href={href}
        className="link-acao"
        onClick={(e) => {
          if (window.history.length > 1) {
            e.preventDefault();
            router.back();
          }
        }}
      >
        ← {rotulo}
      </Link>
    </p>
  );
}
