import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarVendas } from "../../lib/api.ts";
import { ROTULO_RECEBIMENTO, hrefVenda } from "../../lib/financeiro.ts";
import { data, kg, moeda, numero } from "../../lib/formato.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Vendas — Fazenda Horizonte" };

// Vendas (Parte 7, spec 12.2 e 15): cada venda gera 1 receita (e 1 despesa se houver frete/comissão),
// tira os animais do rebanho ativo e mantém as fichas. Morte, perda e descarte: pela ficha do animal.
export default async function Vendas() {
  await connection();
  const lista = await buscarVendas();
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Vendas</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/vendas/nova" className="botao botao-principal">
              Registrar venda
            </Link>
          </div>
        </div>
        <p className="texto-suave">
          A venda lança a receita uma vez só e muda o status dos animais para vendido, sem apagar nada. Morte, perda ou descarte: abra a ficha do animal e use <strong>Editar</strong>{" "}
          (status morto ou baixado, com data e motivo).
        </p>
      </header>
      <VazioSimples tela="vendas" />
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo das vendas">
            <div className="card">
              <h3>Vendas</h3>
              <p className="card-valor">{numero(lista.total)}</p>
              <p className="card-aux">{lista.totais.animais === 1 ? "1 animal vendido" : `${numero(lista.totais.animais)} animais vendidos`}</p>
            </div>
            <div className="card">
              <h3>Receita das vendas</h3>
              <p className="card-valor">{moeda(lista.totais.valorCentavos)}</p>
              <p className="card-aux">despesas da venda {moeda(lista.totais.despesasCentavos)}</p>
            </div>
            <div className="card">
              <h3>A receber</h3>
              <p className="card-valor">{moeda(lista.totais.pendenteCentavos)}</p>
              <p className="card-aux">vendas com recebimento pendente</p>
            </div>
          </section>
          <section className="bloco" aria-labelledby="t-vendas">
            <h2 id="t-vendas">Vendas registradas</h2>
            {lista.total === 0 ? (
              <p className="lista-vazia">Nenhuma venda registrada.</p>
            ) : (
              <ol className="lista">
                {lista.vendas.map((v) => (
                  <li key={v.id} className="item-atividade">
                    <time dateTime={v.data} className="item-data">
                      {data(v.data)}
                    </time>
                    <div>
                      <p>
                        <Link href={hrefVenda(v.id)}>
                          <strong>{v.quantidade === 1 ? v.animais[0].codigo : `${v.quantidade} animais`}</strong> para {v.comprador}
                        </Link>
                      </p>
                      <p className="item-meta">
                        {v.modoPrecoRotulo}
                        {v.pesoTotalKg ? ` · ${kg(v.pesoTotalKg)}` : ""} · <span className="valor-dado">{moeda(v.valorTotalCentavos)}</span> ·{" "}
                        <span className={`etiqueta ${v.recebimento === "recebido" ? "etiqueta-lanc-pago" : "etiqueta-lanc-pendente"}`}>{ROTULO_RECEBIMENTO[v.recebimento]}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
}
