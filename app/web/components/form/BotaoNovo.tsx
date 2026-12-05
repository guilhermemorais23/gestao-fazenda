"use client";

import { useRouter } from "next/navigation";
import { CADASTRO_NOVO, hrefNovo } from "../../lib/novoItem.ts";
import type { TipoNovo } from "../../lib/novoItem.ts";
import { usePerfilTela } from "../../lib/perfilTela.tsx";
import { marcarVolta } from "./useRascunho";

// v1.1.1: "+" ao lado do campo: leva direto para a tela de cadastro e, ao salvar, volta para cá.
// Só para o administrador (o perfil Campo não cadastra local, lote nem produto).
export default function BotaoNovo({ tipo, campo }: { tipo: TipoNovo; campo: string }) {
  const router = useRouter();
  const perfil = usePerfilTela();
  if (perfil !== null && perfil !== "administrador") return null;
  const { href, rotulo } = CADASTRO_NOVO[tipo];
  return (
    <a
      href={href}
      className="botao-novo"
      aria-label={rotulo}
      title={rotulo}
      onClick={(e) => {
        e.preventDefault();
        // v1.1.2: o que já foi preenchido fica guardado e volta quando a pessoa voltar.
        marcarVolta(campo);
        router.push(hrefNovo(tipo, window.location.pathname + window.location.search));
      }}
    >
      <span aria-hidden="true">+</span>
    </a>
  );
}
