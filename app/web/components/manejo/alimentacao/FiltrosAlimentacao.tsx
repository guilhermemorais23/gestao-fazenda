"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../../Icone";
import { BASE_ALIMENTACAO, hrefAlimentacao } from "../../../lib/alimentacao.ts";
import type { ProdutoConsumido } from "../../../lib/alimentacao.ts";
import { FILTROS_PADRAO, opcoesSemApi, trocarFiltro } from "../../../lib/filtros.ts";
import type { CampoFiltro, Filtros } from "../../../lib/filtros.ts";
import type { OpcoesFiltro } from "../../../lib/tipos.ts";

type Props = {
  /** Opções de /api/filtros; null = API fora do ar (selects desligados). */
  opcoes: OpcoesFiltro | null;
  /** Período e lote lidos da URL (sem espécie: o lote já diz a espécie). */
  atuais: Filtros;
  /** Produto da URL (?produto=). */
  produto: number | null;
  /** Produtos com fornecimento no período (as opções do select de produto). */
  produtos: ProdutoConsumido[];
};

// Uma linha: período, lote, produto e "Limpar filtros". Trocar um select muda a URL na hora (sem
// "Aplicar"); a página do servidor lê a URL nova. Período e lote vão para a API; o produto é
// filtrado na página, sobre os fornecimentos do período.
export default function FiltrosAlimentacao({ opcoes, atuais, produto, produtos }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic({ ...atuais, produto });

  function ir(novo: Filtros & { produto: number | null }) {
    iniciar(() => {
      mostrar(novo);
      router.push(hrefAlimentacao(novo, novo.produto), { scroll: false });
    });
  }

  function trocar(campo: CampoFiltro, valor: string) {
    ir({ ...trocarFiltro(mostrado, campo, valor), produto: mostrado.produto });
  }

  const desligado = opcoes === null;
  const lista = opcoes ?? opcoesSemApi(mostrado);
  const temFiltro = mostrado.periodo !== FILTROS_PADRAO.periodo || mostrado.lote !== null || mostrado.produto !== null;

  return (
    <div className="animais-v3-campos ali-filtros" role="group" aria-label="Filtros da alimentação" data-pendente={pendente || undefined}>
      <div className="filtro">
        <label htmlFor="ali-periodo">Período</label>
        <select id="ali-periodo" value={String(mostrado.periodo)} disabled={desligado} onChange={(e) => trocar("periodo", e.target.value)}>
          {lista.periodos.map((p) => (
            <option key={p.valor} value={String(p.valor)}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="ali-lote">Lote</label>
        <select id="ali-lote" value={mostrado.lote === null ? "" : String(mostrado.lote)} disabled={desligado} onChange={(e) => trocar("lote", e.target.value)}>
          <option value="">Todos os lotes</option>
          {lista.lotes.map((l) => (
            <option key={l.id} value={String(l.id)}>
              {l.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="ali-produto">Produto</label>
        <select
          id="ali-produto"
          value={mostrado.produto === null ? "" : String(mostrado.produto)}
          disabled={desligado}
          onChange={(e) => ir({ ...mostrado, produto: /^[1-9]\d{0,8}$/.test(e.target.value) ? Number(e.target.value) : null })}
        >
          <option value="">Todos os produtos</option>
          {produtos.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="filtros-limpar ali-limpar">
        {temFiltro && !desligado ? (
          <Link href={BASE_ALIMENTACAO} className="link-acao link-limpar" scroll={false}>
            <Icone nome="atualizar" tamanho={16} />
            Limpar filtros
          </Link>
        ) : null}
        <p className="filtros-status" aria-live="polite">
          {pendente ? "Atualizando…" : ""}
        </p>
      </div>
    </div>
  );
}
