"use client";

import { useId, useState } from "react";
import { moeda } from "../../lib/formato.ts";
import { reaisInteiros } from "../../lib/painel.ts";
import type { Agrupamento, Variacao } from "../../lib/painel.ts";
import type { PontoFinanceiroTopo } from "../../lib/tipos.ts";
import Cartao from "./Cartao";
import GraficoArea from "./GraficoArea";
import Pilula from "./Pilula";

type Props = { opcoes: Partial<Record<Agrupamento, PontoFinanceiroTopo[]>>; receitas: number; despesas: number; variacao: Variacao | null };

const ROTULO: Record<Agrupamento, string> = { semana: "Por semana", mes: "Por mês" };

// Receitas x Despesas: legenda com os totais, pílula de variação do resultado e o seletor
// semana/mês (só aparece quando a API manda as duas séries).
export default function PainelFinanceiro({ opcoes, receitas, despesas, variacao }: Props) {
  const id = useId();
  const disponiveis = (["semana", "mes"] as const).filter((a) => opcoes[a]?.length);
  const [escolha, setEscolha] = useState<Agrupamento>(disponiveis[0] ?? "semana");
  const agrupamento = disponiveis.includes(escolha) ? escolha : disponiveis[0];
  const pontos = agrupamento ? (opcoes[agrupamento] ?? []) : [];

  return (
    <Cartao
      titulo="Receitas x Despesas"
      id={`${id}-t`}
      extra={
        <>
          <Pilula v={variacao} />
          {disponiveis.length > 1 ? (
            <label className="seletor-compacto">
              <span className="sr-only">Agrupar por</span>
              <select value={agrupamento} onChange={(e) => setEscolha(e.target.value as Agrupamento)}>
                {disponiveis.map((a) => (
                  <option key={a} value={a}>
                    {ROTULO[a]}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </>
      }
    >
      <ul className="legenda-totais">
        <li>
          <span className="bolinha bolinha-verde" aria-hidden="true" />
          Receitas <strong>{reaisInteiros(receitas)}</strong>
        </li>
        <li>
          <span className="bolinha bolinha-vermelha" aria-hidden="true" />
          Despesas <strong>{reaisInteiros(despesas)}</strong>
        </li>
      </ul>
      {pontos.length ? (
        <GraficoArea
          rotulos={pontos.map((p) => p.rotulo)}
          formato="moeda"
          doZero
          largura={520}
          altura={210}
          series={[
            { chave: "receitas", nome: "Receitas", cor: "verde", valores: pontos.map((p) => p.receitasCentavos) },
            { chave: "despesas", nome: "Despesas", cor: "vermelho", valores: pontos.map((p) => p.despesasCentavos) },
          ]}
          descricao={`Receitas e despesas ${agrupamento === "mes" ? "por mês" : "por semana"}. Total de receitas ${moeda(receitas)}; total de despesas ${moeda(despesas)}.`}
        />
      ) : (
        <p className="lista-vazia">Nenhum lançamento no período.</p>
      )}
    </Cartao>
  );
}
