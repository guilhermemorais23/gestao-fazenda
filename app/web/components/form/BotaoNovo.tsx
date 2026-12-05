"use client";

import { useRouter } from "next/navigation";
import { CADASTRO_NOVO, hrefNovo } from "../../lib/novoItem.ts";
import type { TipoNovo } from "../../lib/novoItem.ts";
import { usePerfilTela } from "../../lib/perfilTela.tsx";

// v1.1.1: "+" ao lado do campo: leva direto para a tela de cadastro e, ao salvar, volta para cá.
// Só para o administrador (o perfil Campo não cadastra local, lote nem produto).
export default function BotaoNovo({ tipo }: { tipo: TipoNovo }) {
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
        router.push(hrefNovo(tipo, window.location.pathname + window.location.search));
      }}
    >
      <span aria-hidden="true">+</span>
    </a>
  );
}
