"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Sair (Parte 8): apaga a sessão na API e volta para o login; o refresh refaz o layout sem o usuário.
export default function BotaoSair() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  async function sair() {
    setSaindo(true);
    try {
      await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }
  return (
    <button type="button" className="botao botao-secundario botao-sair" onClick={sair} disabled={saindo}>
      {saindo ? "Saindo…" : "Sair"}
    </button>
  );
}
