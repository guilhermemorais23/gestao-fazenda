import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarAlertas } from "../../lib/api.ts";
import { data, moeda, numero, prazo } from "../../lib/formato.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { ROTULO_STATUS_ALERTA, acoesDoAlerta, lerFiltrosAlertas } from "../../lib/manejo.ts";
import { TIPOS_ALERTA } from "../../lib/painel.ts";
import { ICONE_STATUS_ALERTA, TOM_STATUS_ALERTA, abasAlertas, alertaAtrasado, hrefAlertas, opcoesTipoAlerta, visualDoAlerta } from "../../lib/listaAlertas.ts";
import BotaoAcao from "../../components/BotaoAcao";
import Icone from "../../components/Icone";
import VazioSimples from "../../components/VazioSimples";
import SeletorTipoAlerta from "../../components/alertas/SeletorTipoAlerta";
import CabecalhoTela from "../../components/visual/CabecalhoTela";
import CardIndicador from "../../components/visual/CardIndicador";
import "./alertas.css";

export const metadata: Metadata = { title: "Alertas — Fazenda Horizonte" };

const STATUS = ["novo", "visto", "resolvido"] as const;

// Alertas (Parte 8, spec 18): novo → visto → resolvido. Sem envio por WhatsApp/e-mail nesta etapa.
// Parte 12: visual novo. Cards e abas por status e seletor de tipo mudam a mesma URL de antes
// (?status=&tipo=, a API filtra). As ações de cada alerta são as mesmas (acoesDoAlerta).
export default async function Alertas({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const f = lerFiltrosAlertas(await searchParams, TIPOS_ALERTA);
  const lista = await buscarAlertas(f.status === "abertos" ? null : f.status, f.tipo);
  return (
    <div className="pagina animais-v3 alr-lista">
      <CabecalhoTela
        titulo="Alertas"
        subtitulo={
          <>
            Estoque baixo, manejo e vacina próximos, animal sem pesagem, parto previsto, atividade atrasada e despesa acima do limite. Aviso por WhatsApp ou e-mail:{" "}
            <em>Futuro</em>.
          </>
        }
      />
      <VazioSimples tela="alertas" />
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="alr-cards" aria-label="Resumo dos alertas">
            {STATUS.map((s) => (
              <CardIndicador
                key={s}
                icone={ICONE_STATUS_ALERTA[s]}
                tom={TOM_STATUS_ALERTA[s]}
                titulo={`${ROTULO_STATUS_ALERTA[s]}s`}
                valor={numero(lista.contagem[s] ?? 0)}
                sub={f.status === s ? "Filtro ativo" : "Toque para filtrar"}
                href={hrefAlertas({ ...f, status: f.status === s ? "abertos" : s })}
                ativo={f.status === s}
              />
            ))}
          </section>

          <div className="alr-barra">
            <nav className="abas-especie alr-abas" aria-label="Status dos alertas">
              {abasAlertas(lista.contagem).map((a) => (
                <Link key={a.valor} href={hrefAlertas({ ...f, status: a.valor })} className="aba-especie" aria-current={f.status === a.valor ? "page" : undefined} scroll={false}>
                  {a.rotulo}
                  <span className="aba-especie-num">({a.n})</span>
                </Link>
              ))}
            </nav>
            <SeletorTipoAlerta opcoes={opcoesTipoAlerta(lista.tipos, f)} valor={f.tipo ?? ""} />
          </div>

          <section className="vg-painel alr-painel" aria-labelledby="t-alertas">
            <h2 id="t-alertas" aria-live="polite">
              {lista.alertas.length === 1 ? "1 alerta" : `${numero(lista.alertas.length)} alertas`}
            </h2>
            {lista.alertas.length === 0 ? (
              <p className="alr-vazio">
                Nenhum alerta com esses filtros.{" "}
                {f.status !== "abertos" || f.tipo ? (
                  <Link href="/alertas" className="link-acao" scroll={false}>
                    Ver os abertos
                  </Link>
                ) : null}
              </p>
            ) : (
              <ul className="alr-itens">
                {lista.alertas.map((a) => {
                  const visual = visualDoAlerta(a.tipo);
                  const atrasado = alertaAtrasado(a);
                  return (
                    <li key={a.id} className="alr-item" data-status={a.status}>
                      <span className={`alr-icone vn-icone-${visual.tom}`} aria-hidden="true">
                        <Icone nome={visual.icone} tamanho={20} />
                      </span>
                      <div className="alr-textos">
                        <p className="alr-titulo">
                          <strong>{a.titulo}</strong>
                          <span className={`etiqueta etiqueta-${a.status === "resolvido" ? "neutra" : a.status}`}>{ROTULO_STATUS_ALERTA[a.status]}</span>
                        </p>
                        <p className="alr-meta">
                          <span className="alr-assunto">{a.tipoRotulo}</span>
                          {a.dataPrevista ? (
                            <>
                              {" · "}
                              <span data-atrasado={atrasado || undefined} className="alr-prazo">
                                {data(a.dataPrevista)} ({prazo(a.diasParaPrazo)})
                              </span>
                            </>
                          ) : null}
                          {" · "}aberto em {data(a.criadoEm)}
                          {a.atualizadoPor ? ` · último status por ${a.atualizadoPor}` : ""}
                        </p>
                        {a.link ? (
                          <p className="alr-meta">
                            <Link href={a.link.href} className="link-acao">
                              {a.link.rotulo}
                            </Link>
                          </p>
                        ) : null}
                        {a.automatico && a.status !== "resolvido" ? <p className="alr-meta">Resolve sozinho quando o estoque volta acima do mínimo.</p> : null}
                      </div>
                      <div className="alr-acoes">
                        {acoesDoAlerta(a).map((x) => (
                          <BotaoAcao key={x.status} url={`/api/alertas/${a.id}`} corpo={{ status: x.status }} rotulo={x.rotulo} rotuloAria={`${x.rotulo}: ${a.titulo}`} principal={x.status === "resolvido"} />
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <p className="texto-suave alr-nota">
            Regras da demo: despesas do mês acima de {moeda(lista.regras.limiteDespesaMesCentavos)}; animal sem pesagem há mais de {lista.regras.diasSemPesagem} dias. As regras aparecem em
            Configurações.
          </p>
        </>
      )}
    </div>
  );
}
