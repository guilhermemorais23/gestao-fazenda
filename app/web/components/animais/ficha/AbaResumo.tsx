import Link from "next/link";
import { ROTULO_EVENTO, ROTULO_ESPECIE, ROTULO_SEXO, hrefAba, rotuloCategoria, rotuloDe, textoGmd, textoIdade } from "../../../lib/animais.ts";
import { ROTULO_PROXIMA, hrefProximaAcao, resumoDoPeso, situacaoReprodutiva, statusSanitario, textoDias, textoGanho } from "../../../lib/ficha.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import { hrefManejo } from "../../../lib/manejo.ts";
import { hrefVenda } from "../../../lib/financeiro.ts";
import { pesagensValidas } from "../../../lib/pesagens.ts";
import type { FichaAnimal, Manejo } from "../../../lib/tipos.ts";
import GraficoPesoFicha from "./GraficoPesoFicha";
import IconeFicha from "./IconeFicha";
import type { NomeIconeFicha } from "./IconeFicha";
import { Dado, LinkEntrada, Painel, Vazio } from "./Comum";

type Props = { f: FichaAnimal; admin: boolean; hoje: string; lote: number | null };

export default function AbaResumo({ f, admin, hoje, lote }: Props) {
  const a = f.animal;
  const validas = pesagensValidas(f.pesagens);
  const peso = resumoDoPeso(validas);
  const gmdMedio = textoGmd(peso?.gmdMedio ?? null);
  const femea = a.sexo === "F";

  return (
    <div className="fa-resumo">
      <div className="fa-linha-1">
        <Painel titulo="Informações principais" id="t-info">
          <dl className="fa-dados">
            <Dado rotulo="Código">{a.codigo}</Dado>
            {a.nome ? <Dado rotulo="Nome">{a.nome}</Dado> : null}
            <Dado rotulo="Espécie">{ROTULO_ESPECIE[a.especie]}</Dado>
            <Dado rotulo="Raça">{a.raca ?? "Não informada"}</Dado>
            <Dado rotulo="Sexo">{ROTULO_SEXO[a.sexo]}</Dado>
            <Dado rotulo="Data de nascimento">
              {a.nascimento ? `${data(a.nascimento)}${a.nascimentoEstimado ? " (estimada)" : ""}` : "Não informada"}
            </Dado>
            <Dado rotulo="Idade">{textoIdade(a.idadeMeses)}</Dado>
            <Dado rotulo="Brinco/RFID">{a.brinco ?? "—"}</Dado>
            <Dado rotulo="Lote atual">
              {a.loteId !== null && a.loteNome ? (
                <Link href={hrefLote(a.loteId)} className="fa-etiqueta-lote">
                  {a.loteNome}
                </Link>
              ) : (
                <span className="texto-suave">Sem lote</span>
              )}
            </Dado>
            <Dado rotulo="Localização">{a.localNome ?? "—"}</Dado>
          </dl>
        </Painel>

        <Painel
          titulo="Evolução do peso"
          id="t-evolucao"
          extra={
            <Link href={hrefAba(a.codigo, "pesagens", lote)} className="link-acao" scroll={false}>
              Ver pesagens
            </Link>
          }
        >
          {validas.length === 0 ? (
            <Vazio>{f.pesagens.length === 0 ? "Nenhuma pesagem registrada." : "Nenhuma pesagem válida: as que existem foram anuladas."}</Vazio>
          ) : (
            <GraficoPesoFicha codigo={a.codigo} pesagens={validas} />
          )}
          {peso ? (
            <dl className="fa-faixa-peso">
              <div>
                <dt>Peso inicial</dt>
                <dd>{kg(peso.inicialKg)}</dd>
              </div>
              <div>
                <dt>Peso atual</dt>
                <dd>{kg(peso.atualKg)}</dd>
              </div>
              <div>
                <dt>Ganho total</dt>
                <dd data-sinal={peso.ganhoKg > 0 ? "positivo" : peso.ganhoKg < 0 ? "negativo" : undefined}>{textoGanho(peso.ganhoKg)}</dd>
              </div>
              <div>
                <dt>GMD médio</dt>
                <dd data-sinal={gmdMedio.sinal ?? undefined}>{peso.gmdMedio === null ? "—" : gmdMedio.texto}</dd>
              </div>
            </dl>
          ) : null}
          {peso && peso.dias > 0 ? (
            <p className="fa-nota">
              {validas.length} pesagens válidas em {peso.dias} dias. GMD médio = ganho total ÷ dias entre a primeira e a última.
            </p>
          ) : null}
        </Painel>
      </div>

      <div className="fa-linha-2">
        <StatusSanitario manejos={f.manejo} hoje={hoje} codigo={a.codigo} lote={lote} />

        {femea ? <Reproducao f={f} hoje={hoje} lote={lote} /> : null}

        <Painel titulo="Categoria e origem" id="t-categoria" icone="etiqueta">
          <dl className="fa-dados">
            <Dado rotulo="Categoria">
              <span className="fa-etiqueta-categoria">{rotuloCategoria(a.categoria)}</span>
            </Dado>
            <Dado rotulo="Origem">{a.origemRotulo}</Dado>
            <Dado rotulo="Data de entrada">{data(a.dataEntrada)}</Dado>
            {a.entrada ? (
              <Dado rotulo="Entrada">
                <LinkEntrada e={a.entrada} />
              </Dado>
            ) : null}
            {admin && f.custoAquisicaoCentavos !== null ? <Dado rotulo="Custo de aquisição">{moeda(f.custoAquisicaoCentavos)}</Dado> : null}
            {a.dataSaida ? (
              <Dado rotulo="Saída">
                {data(a.dataSaida)}
                {a.motivoSaida ? ` — ${a.motivoSaida}` : ""}
              </Dado>
            ) : null}
            {admin && a.venda ? (
              <Dado rotulo="Venda">
                <Link href={hrefVenda(a.venda.id)}>
                  {data(a.venda.data)} · {a.venda.comprador}
                </Link>
                <span className="texto-suave"> · {moeda(a.venda.valorCentavos)}</span>
              </Dado>
            ) : null}
          </dl>
          {a.observacoes ? <p className="fa-observacao">{a.observacoes}</p> : null}
        </Painel>

        <ProximasAcoes f={f} hoje={hoje} />
      </div>

      <Painel
        titulo="Últimas atividades"
        id="t-ultimas"
        icone="lista"
        extra={
          <Link href={hrefAba(a.codigo, "movimentacoes", lote)} className="link-acao" scroll={false}>
            Ver linha do tempo completa
          </Link>
        }
      >
        {f.linhaDoTempo.length === 0 ? (
          <Vazio>Nenhum evento registrado.</Vazio>
        ) : (
          <ol className="fa-atividades">
            {f.linhaDoTempo.slice(0, 5).map((e, i) => (
              <li key={`${e.data}-${e.tipo}-${i}`}>
                <span className="fa-ponto-evento" data-tipo={e.tipo} aria-hidden="true" />
                <div>
                  <p className="fa-atividade-titulo">{rotuloDe(ROTULO_EVENTO, e.tipo, e.tipo)}</p>
                  <p className="fa-atividade-texto">{e.texto}</p>
                </div>
                <time dateTime={e.data} className="fa-atividade-data">
                  {data(e.data)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </Painel>
    </div>
  );
}

function LinhaManejo({ rotulo, m }: { rotulo: string; m: Manejo | null }) {
  return (
    <Dado rotulo={rotulo}>
      {m ? (
        <>
          <Link href={hrefManejo(m.id)}>{m.produto ?? m.tipoRotulo}</Link>
          <span className="texto-suave"> · {data(m.data)}</span>
          {m.animalCodigo ? null : <span className="texto-suave"> (no lote)</span>}
        </>
      ) : (
        <span className="texto-suave">Nenhum registro</span>
      )}
    </Dado>
  );
}

function StatusSanitario({ manejos, hoje, codigo, lote }: { manejos: Manejo[]; hoje: string; codigo: string; lote: number | null }) {
  const s = statusSanitario(manejos, hoje);
  return (
    <Painel
      titulo="Status sanitário"
      id="t-sanitario"
      icone="seringa"
      extra={
        <Link href={hrefAba(codigo, "manejo", lote)} className="link-acao" scroll={false}>
          Ver manejo
        </Link>
      }
    >
      <dl className="fa-dados">
        <LinhaManejo rotulo="Última vacina" m={s.ultimaVacina} />
        <LinhaManejo rotulo="Última vermifugação" m={s.ultimaVermifugacao} />
        <LinhaManejo rotulo="Último tratamento" m={s.ultimoTratamento} />
        <Dado rotulo="Próximo manejo">
          {s.proximo ? (
            <>
              {data(s.proximo.data)} <span className="texto-suave">({textoDias(s.proximo.data, hoje)})</span>
            </>
          ) : (
            <span className="texto-suave">Nenhum marcado</span>
          )}
        </Dado>
        <Dado rotulo="Carência">
          <span className="texto-suave">
            Não controlada nesta demo <span className="etiqueta etiqueta-neutra">Futuro</span>
          </span>
        </Dado>
      </dl>
    </Painel>
  );
}

function Reproducao({ f, hoje, lote }: { f: FichaAnimal; hoje: string; lote: number | null }) {
  const s = situacaoReprodutiva(f.reproducao, f.animal.codigo, hoje);
  return (
    <Painel
      titulo="Situação reprodutiva"
      id="t-reproducao"
      icone="coracao"
      extra={
        <Link href={hrefAba(f.animal.codigo, "manejo", lote)} className="link-acao" scroll={false}>
          Ver eventos
        </Link>
      }
    >
      <p className={`fa-situacao fa-situacao-${s.tom}`}>{s.texto}</p>
      {s.detalhe ? <p className="fa-situacao-detalhe">{s.detalhe}</p> : null}
      {s.evento?.machoCodigo ? <p className="texto-suave">Reprodutor: {s.evento.machoCodigo}</p> : null}
      <p className="texto-suave">
        {f.reproducao.length === 1 ? "1 evento registrado" : `${f.reproducao.length} eventos registrados`}
        {f.animal.filhos.length ? ` · ${f.animal.filhos.length === 1 ? "1 cria" : `${f.animal.filhos.length} crias`} cadastrada${f.animal.filhos.length === 1 ? "" : "s"}` : ""}
      </p>
    </Painel>
  );
}

const ICONE_PROXIMA: Record<string, NomeIconeFicha> = { manejo: "seringa", parto: "coracao", atividade: "tarefa", alerta: "alerta" };

function ProximasAcoes({ f, hoje }: { f: FichaAnimal; hoje: string }) {
  const lista = f.proximasAcoes;
  return (
    <Painel titulo="Próximas ações previstas" id="t-proximas" icone="relogio">
      {lista === undefined ? (
        <Vazio>Não foi possível ler as próximas ações.</Vazio>
      ) : lista.length === 0 ? (
        <Vazio>{f.animal.status === "ativo" ? "Nada previsto para este animal nem para o lote dele." : "Animal fora do rebanho ativo: nada previsto."}</Vazio>
      ) : (
        <ul className="fa-proximas">
          {lista.map((p, i) => (
            <li key={`${p.tipo}-${p.manejoId ?? p.tarefaId ?? p.alertaId ?? i}`}>
              <span className="fa-proxima-icone" aria-hidden="true">
                <IconeFicha nome={ICONE_PROXIMA[p.tipo] ?? "relogio"} tamanho={18} />
              </span>
              <div>
                <Link href={hrefProximaAcao(p)} className="fa-proxima-titulo">
                  {p.titulo}
                </Link>
                <p className="fa-proxima-meta">
                  {ROTULO_PROXIMA[p.tipo]} · {p.alvo === "animal" ? "neste animal" : `lote ${f.animal.loteNome ?? ""}`.trim()}
                </p>
              </div>
              <span className="fa-proxima-data" data-atrasada={p.atrasada || undefined}>
                {p.data ? (
                  <>
                    {data(p.data)}
                    <span className="fa-proxima-quando">{p.atrasada ? "atrasada" : textoDias(p.data, hoje)}</span>
                  </>
                ) : (
                  "Em aberto"
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}
