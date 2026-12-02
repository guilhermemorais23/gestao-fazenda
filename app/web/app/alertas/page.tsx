import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarAlertas } from "../../lib/api.ts";
import { data, moeda, numero, prazo } from "../../lib/formato.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { ROTULO_STATUS_ALERTA, acoesDoAlerta, lerFiltrosAlertas } from "../../lib/manejo.ts";
import FiltrosUrl from "../../components/FiltrosUrl";
import BotaoAcao from "../../components/BotaoAcao";
import BotaoVoltar from "../../components/BotaoVoltar";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Alertas — Fazenda Horizonte" };

const TIPOS = ["estoque_minimo", "vacina", "vermifugacao", "manejo", "sem_pesagem", "parto", "atividade", "despesa_limite"];

// Alertas (Parte 8, spec 18): novo → visto → resolvido. Sem envio por WhatsApp/e-mail nesta etapa.
export default async function Alertas({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const f = lerFiltrosAlertas(await searchParams, TIPOS);
  const lista = await buscarAlertas(f.status === "abertos" ? null : f.status, f.tipo);
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-titulo">
          <h1>Alertas</h1>
          <span className="selo">DADOS FICTÍCIOS</span>
        </div>
        <p className="texto-suave">
          Estoque baixo, manejo e vacina próximos, animal sem pesagem, parto previsto, atividade atrasada e despesa acima do limite. Aviso por WhatsApp ou e-mail: <em>Futuro</em>.
        </p>
        {lista ? (
          <FiltrosUrl
            base="/alertas"
            campos={[
              {
                nome: "status",
                rotulo: "Status",
                valor: f.status,
                padrao: "abertos",
                opcoes: [
                  { valor: "abertos", rotulo: "Abertos" },
                  { valor: "novo", rotulo: "Novos" },
                  { valor: "visto", rotulo: "Vistos" },
                  { valor: "resolvido", rotulo: "Resolvidos" },
                  { valor: "todos", rotulo: "Todos" },
                ],
              },
              { nome: "tipo", rotulo: "Tipo", valor: f.tipo ?? "", opcoes: [{ valor: "", rotulo: "Todos" }, ...lista.tipos] },
            ]}
          />
        ) : null}
      </header>
      <VazioSimples tela="alertas" />
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards grade-contagem" aria-label="Resumo dos alertas">
            {(["novo", "visto", "resolvido"] as const).map((s) => (
              <div className="card" key={s}>
                <h3>{ROTULO_STATUS_ALERTA[s]}s</h3>
                <p className="card-valor">{numero(lista.contagem[s] ?? 0)}</p>
              </div>
            ))}
          </section>
          <section className="bloco" aria-labelledby="t-alertas">
            <h2 id="t-alertas">Lista</h2>
            {lista.alertas.length === 0 ? (
              <p className="lista-vazia">Nenhum alerta com esses filtros.</p>
            ) : (
              <ul className="lista lista-alertas-completa">
                {lista.alertas.map((a) => (
                  <li key={a.id} className="item-alerta-completo" data-status={a.status}>
                    <div className="item-alerta-texto">
                      <p className="item-linha-etiqueta">
                        <strong>{a.titulo}</strong>
                        <span className={`etiqueta etiqueta-${a.status === "resolvido" ? "neutra" : a.status}`}>{ROTULO_STATUS_ALERTA[a.status]}</span>
                      </p>
                      <p className="item-meta">
                        {a.tipoRotulo}
                        {a.dataPrevista ? ` · ${data(a.dataPrevista)} (${prazo(a.diasParaPrazo)})` : ""} · aberto em {data(a.criadoEm)}
                        {a.atualizadoPor ? ` · último status por ${a.atualizadoPor}` : ""}
                      </p>
                      {a.link ? (
                        <p className="item-meta">
                          <Link href={a.link.href}>{a.link.rotulo}</Link>
                        </p>
                      ) : null}
                      {a.automatico && a.status !== "resolvido" ? <p className="item-meta">Resolve sozinho quando o estoque volta acima do mínimo.</p> : null}
                    </div>
                    <div className="item-alerta-acoes">
                      {acoesDoAlerta(a).map((x) => (
                        <BotaoAcao key={x.status} url={`/api/alertas/${a.id}`} corpo={{ status: x.status }} rotulo={x.rotulo} rotuloAria={`${x.rotulo}: ${a.titulo}`} principal={x.status === "resolvido"} />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="bloco-nota">
              Regras da demo: despesas do mês acima de {moeda(lista.regras.limiteDespesaMesCentavos)}; animal sem pesagem há mais de {lista.regras.diasSemPesagem} dias. As regras aparecem em Configurações (Parte 9).
            </p>
          </section>
        </>
      )}
    </div>
  );
}
