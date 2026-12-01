import type { Metadata } from "next";
import Link from "next/link";
import { buscarAtividades, buscarManejos, buscarReproducao, buscarSessao } from "../../lib/api.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import {
  ROTULO_STATUS,
  acoesDoEvento,
  contagemAtividades,
  diaMes,
  eventosDaAgenda,
  eventosDoDia,
  hrefDia,
  lerAgendaUrl,
  proximasAtividades,
  rotuloQuando,
} from "../../lib/agenda.ts";
import type { EventoAgenda } from "../../lib/agenda.ts";
import Cartao from "../../components/visao/Cartao";
import CalendarioMes from "../../components/manejo/agenda/CalendarioMes";
import IconeAgenda from "../../components/manejo/agenda/IconeAgenda";
import MenuEvento from "../../components/manejo/agenda/MenuEvento";
import "./manejo.css";

export const metadata: Metadata = { title: "Manejo — Fazenda Horizonte" };

// Abas da home do manejo: a Agenda é esta página; as outras abrem as telas que já existem.
const ABAS = [
  { rotulo: "Agenda", href: "/manejo" },
  { rotulo: "Atividades", href: "/manejo/atividades" },
  { rotulo: "Sanidade", href: "/manejo/sanidade" },
  { rotulo: "Reprodução", href: "/manejo/reproducao" },
  { rotulo: "Alimentação", href: "/manejo/alimentacao" },
];

/** Dia de hoje em Brasília (só se a API de atividades não respondeu: ela é quem diz o "hoje" da demo). */
function hojeBrasilia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const meta = (e: EventoAgenda) => [e.alvo, e.responsavel ? `Responsável: ${e.responsavel}` : null].filter(Boolean).join(" | ");

// Home do manejo (visual novo): calendário do mês, atividades do dia escolhido e as próximas.
// Tudo vem da API (atividades, sanidade e reprodução); ler searchParams (Promise no Next 16) já
// deixa a página dinâmica. Nenhum valor em R$ aparece aqui (o Campo também usa).
export default async function Manejo({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [atividades, sanidade, reproducao, sessao] = await Promise.all([buscarAtividades(null), buscarManejos(null), buscarReproducao(), buscarSessao()]);
  const hoje = atividades?.hoje ?? hojeBrasilia();
  const { mes, dia } = lerAgendaUrl(params, hoje);
  const perfil = sessao?.usuario.perfil ?? null;

  const eventos = eventosDaAgenda({ atividades, sanidade, reproducao }, hoje);
  const porDia = new Map<string, number>();
  for (const e of eventos) porDia.set(e.data, (porDia.get(e.data) ?? 0) + 1);
  const doDia = eventosDoDia(eventos, dia);
  const proximas = proximasAtividades(eventos, hoje, 4);
  const faltando = [atividades ? null : "atividades", sanidade ? null : "sanidade", reproducao ? null : "reprodução"].filter(Boolean);

  return (
    <div className="dashboard visao manejo-home">
      <header className="visao-cabecalho">
        <div>
          <h1>Manejo</h1>
          <p className="visao-subtitulo">Planejamento e controle das atividades de manejo</p>
        </div>
        <Link href="/manejo/atividades/nova" className="botao botao-principal">
          <IconeAgenda nome="mais" tamanho={18} /> Nova atividade
        </Link>
      </header>

      <nav className="manejo-abas" aria-label="Seções do manejo">
        <ul>
          {ABAS.map((a) => (
            <li key={a.href}>
              <Link href={a.href} className="manejo-aba" aria-current={a.href === "/manejo" ? "page" : undefined}>
                {a.rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {faltando.length === 3 ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : faltando.length ? (
        <p className="aviso" role="status">
          A agenda está sem {faltando.join(" e ")}: a API não respondeu essa parte.
        </p>
      ) : null}

      <div className="agenda-topo">
        <CalendarioMes mes={mes} dia={dia} hoje={hoje} eventosPorDia={porDia} />

        <Cartao titulo={`Atividades do dia (${diaMes(dia)})`} id="titulo-dia" className="agenda-dia-painel" extra={<span className="agenda-contador">{contagemAtividades(doDia.length)}</span>}>
          {doDia.length === 0 ? (
            <p className="lista-vazia">Nada marcado para {dia === hoje ? "hoje" : "este dia"}. Escolha outro dia no calendário.</p>
          ) : (
            <ul className="agenda-lista">
              {doDia.map((e) => (
                <li key={e.chave} className="agenda-item">
                  <span className={`agenda-icone agenda-origem-${e.origem}`}>
                    <IconeAgenda nome={e.icone} tamanho={22} />
                  </span>
                  <span className="agenda-item-texto">
                    <span className="agenda-item-titulo">{e.titulo}</span>
                    {meta(e) ? <span className="agenda-item-meta">{meta(e)}</span> : null}
                  </span>
                  <span className="agenda-item-lado">
                    <span className={`agenda-status agenda-status-${e.status}`}>{ROTULO_STATUS[e.status]}</span>
                    <span className="agenda-item-quando">
                      <IconeAgenda nome="relogio" tamanho={14} />
                      {e.hora ? `${e.hora} · ` : ""}
                      {rotuloQuando(e.data, hoje)}
                    </span>
                  </span>
                  <MenuEvento acoes={acoesDoEvento(e, perfil)} quem={e.titulo} />
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <Cartao
        titulo="Próximas atividades"
        id="titulo-proximas"
        extra={
          <Link href="/manejo/atividades?status=pendente" className="link-acao">
            Ver agenda completa →
          </Link>
        }
      >
        {proximas.length === 0 ? (
          <p className="lista-vazia">Nada marcado para os próximos dias.</p>
        ) : (
          <ul className="agenda-proximas">
            {proximas.map((e) => (
              <li key={e.chave}>
                <Link href={hrefDia(e.data)} scroll={false} className="agenda-proxima" aria-label={`${e.titulo}, ${rotuloQuando(e.data, hoje)}${e.alvo ? `, ${e.alvo}` : ""}: ver o dia na agenda`}>
                  <span className={`agenda-icone agenda-origem-${e.origem}`}>
                    <IconeAgenda nome={e.icone} tamanho={22} />
                  </span>
                  <span className="agenda-proxima-texto">
                    <span className="agenda-item-titulo">{e.titulo}</span>
                    <span className="agenda-item-meta">{rotuloQuando(e.data, hoje)}</span>
                    {e.alvo ? <span className="agenda-item-meta">{e.alvo}</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <footer className="rodape-dados">Dados fictícios · atividades da equipe, manejos sanitários e reprodução</footer>
    </div>
  );
}
