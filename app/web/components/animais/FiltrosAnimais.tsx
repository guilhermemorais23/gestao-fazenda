"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Icone from "../Icone";
import { contarMaisFiltros } from "../../lib/listaAnimais.ts";
import { useRouter } from "next/navigation";
import { LIMITE_BUSCA, ROTULO_ESPECIE, queryDosFiltros, trocarFiltroAnimais } from "../../lib/animais.ts";
import type { CampoFiltroAnimais, ContagemEspecie, FiltrosAnimais } from "../../lib/animais.ts";
import type { OpcoesAnimais } from "../../lib/tipos.ts";

type Props = {
  /** Opções de /api/animais/opcoes; null = API fora do ar (tudo desligado). */
  opcoes: OpcoesAnimais | null;
  /** Filtros que a página leu da URL. */
  atuais: FiltrosAnimais;
  /** Quantos animais de cada espécie com os outros filtros (abas); null = sem lista. */
  contagem: ContagemEspecie | null;
};

// Ordem da imagem aprovada: Todos, Bovinos, Equinos e, no lugar de "Outros", Ovinos.
const ABAS = [
  { valor: "", chave: "todos", rotulo: "Todos" },
  { valor: "bovino", chave: "bovino", rotulo: "Bovinos" },
  { valor: "equino", chave: "equino", rotulo: "Equinos" },
  { valor: "ovino", chave: "ovino", rotulo: "Ovinos" },
] as const;

const ESPERA_BUSCA_MS = 350;

const ORDENS = [
  { valor: "codigo-asc", rotulo: "Código (A–Z)" },
  { valor: "codigo-desc", rotulo: "Código (Z–A)" },
  { valor: "entrada-desc", rotulo: "Mais recentes" },
  { valor: "entrada-asc", rotulo: "Mais antigos" },
  { valor: "peso-desc", rotulo: "Mais pesados" },
  { valor: "peso-asc", rotulo: "Mais leves" },
];

const STATUS = [
  { valor: "ativo", rotulo: "Ativos" },
  { valor: "vendido", rotulo: "Vendidos" },
  { valor: "morto", rotulo: "Mortos" },
  { valor: "baixado", rotulo: "Baixados" },
  { valor: "todos", rotulo: "Todos" },
];

// Mesmo padrão do Dashboard: mudar um select muda a URL na hora (sem "Aplicar") e a página
// do servidor busca a lista nova. A busca espera a pessoa parar de digitar (ou o Enter).
export default function FiltrosAnimais({ opcoes, atuais, contagem }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(atuais);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Mais filtros" (sexo, local e ordem) começa aberto se um deles já vem ligado na URL.
  const [maisAberto, setMaisAberto] = useState(() => contarMaisFiltros(atuais) > 0);
  // Saiu da página com a busca esperando: não navega depois.
  useEffect(() => () => {
    if (espera.current) clearTimeout(espera.current);
  }, []);

  // Texto da busca: muda a cada tecla; a URL só depois da pausa. Se a URL mudar por fora
  // (Voltar do navegador, "Limpar filtros"), o campo acompanha. A própria busca enviada
  // voltando do servidor não apaga o que a pessoa já digitou depois.
  const [texto, setTexto] = useState(atuais.q);
  const [qVisto, setQVisto] = useState(atuais.q);
  const [qEnviado, setQEnviado] = useState(atuais.q);
  if (atuais.q !== qVisto) {
    setQVisto(atuais.q);
    if (atuais.q !== qEnviado) {
      setTexto(atuais.q);
      setQEnviado(atuais.q);
    }
  }

  function ir(novo: FiltrosAnimais, substituir = false) {
    iniciar(() => {
      mostrar(novo);
      const destino = `/animais${queryDosFiltros(novo)}`;
      if (substituir) router.replace(destino, { scroll: false });
      else router.push(destino, { scroll: false });
    });
  }

  function trocar(campo: CampoFiltroAnimais, valor: string) {
    ir(trocarFiltroAnimais({ ...mostrado, q: qEnviado }, campo, valor));
  }

  function enviarBusca(valor: string, substituir: boolean) {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const novo = trocarFiltroAnimais(mostrado, "q", valor);
    setQEnviado(novo.q);
    if (novo.q !== mostrado.q) ir(novo, substituir);
  }

  function digitar(valor: string) {
    setTexto(valor);
    if (espera.current) clearTimeout(espera.current);
    // Enquanto digita, troca a entrada do histórico em vez de criar uma por letra.
    espera.current = setTimeout(() => enviarBusca(valor, true), ESPERA_BUSCA_MS);
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    enviarBusca(texto, false);
  }

  const desligado = opcoes === null;
  const especie = mostrado.especie;
  const lotes = opcoes ? opcoes.lotes.filter((l) => !especie || l.especie === especie) : [];
  // Lote de outra espécie vindo da URL (ex.: Ovinos + Recria bovinos): continua visível no select.
  const loteFora = opcoes?.lotes.find((l) => l.id === mostrado.lote && !lotes.includes(l));
  if (loteFora) lotes.push(loteFora);
  const especies = opcoes?.especies ?? [];
  const categorias = opcoes
    ? especies
        .filter((e) => !especie || e.valor === especie)
        .map((e) => ({
          especie: e.valor,
          itens: opcoes.categoriasPorEspecie[e.valor].filter((c) => !mostrado.sexo || !c.sexo || c.sexo === mostrado.sexo),
        }))
    : [];
  const nMais = contarMaisFiltros(mostrado);

  return (
    <div className="filtros-animais animais-v3-filtros" data-pendente={pendente || undefined}>
      {/* As abas e o select Espécie fazem a mesma coisa (trocar("especie")): ficam sempre iguais. */}
      <div className="abas-especie" role="group" aria-label="Espécie">
        {ABAS.filter((a) => a.valor === "" || desligado || especies.some((e) => e.valor === a.valor)).map((a) => {
          const ativa = (mostrado.especie ?? "") === a.valor;
          return (
            <button key={a.chave} type="button" className="aba-especie" aria-pressed={ativa} disabled={desligado} onClick={() => trocar("especie", a.valor)}>
              {a.rotulo}
              {contagem ? <span className="aba-especie-num">({contagem[a.chave]})</span> : null}
            </button>
          );
        })}
      </div>

      <div className="animais-v3-campos" role="group" aria-label="Filtros da lista">
        <form role="search" className="busca-animais busca-v3" onSubmit={aoEnviar}>
          <label htmlFor="busca-animal" className="sr-only">
            Buscar por brinco, código ou nome
          </label>
          <span className="busca-v3-lupa" aria-hidden="true">
            <Icone nome="busca" tamanho={18} />
          </span>
          <input
            id="busca-animal"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={LIMITE_BUSCA}
            placeholder="Buscar por brinco, código ou nome..."
            value={texto}
            disabled={desligado}
            onChange={(e) => digitar(e.target.value)}
          />
        </form>
        <div className="filtro">
          <label htmlFor="filtro-lote">Lote</label>
          <select
            id="filtro-lote"
            value={mostrado.lote === null ? "" : String(mostrado.lote)}
            disabled={desligado}
            onChange={(e) => trocar("lote", e.target.value)}
          >
            <option value="">Todos os lotes</option>
            <option value="sem">Sem lote</option>
            {lotes.map((l) => (
              <option key={l.id} value={String(l.id)}>
                {l.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-especie">Espécie</label>
          <select id="filtro-especie" value={mostrado.especie ?? ""} disabled={desligado} onChange={(e) => trocar("especie", e.target.value)}>
            <option value="">Todas</option>
            {especies.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-categoria">Categoria</label>
          <select
            id="filtro-categoria"
            value={mostrado.categoria ?? ""}
            disabled={desligado}
            onChange={(e) => trocar("categoria", e.target.value)}
          >
            <option value="">Todas</option>
            {categorias.map((g) => (
              <optgroup key={g.especie} label={ROTULO_ESPECIE[g.especie]}>
                {g.itens.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-status">Status</label>
          <select id="filtro-status" value={mostrado.status} disabled={desligado} onChange={(e) => trocar("status", e.target.value)}>
            {STATUS.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        {/* Fim da linha (imagem): "Limpar filtros" sempre à vista (volta à lista padrão, página 1)
            e, ao lado, "Mais filtros" (sexo, local e ordem), que não cabem na linha. */}
        <div className="filtros-limpar">
          <button
            type="button"
            className="botao-texto mais-filtros-botao"
            aria-expanded={maisAberto}
            aria-controls="mais-filtros"
            title="Mais filtros: sexo, local e ordem"
            disabled={desligado}
            onClick={() => setMaisAberto((a) => !a)}
          >
            <Icone nome="filtro" tamanho={16} />
            <span className="mais-filtros-texto">Mais filtros</span>
            <span className="mais-filtros-num">{nMais || ""}</span>
          </button>
          {!desligado ? (
            <Link href="/animais" className="link-acao link-limpar" scroll={false}>
              <Icone nome="atualizar" tamanho={16} />
              Limpar filtros
            </Link>
          ) : null}
          <p className="filtros-status sr-only" aria-live="polite">
            {pendente ? "Atualizando…" : ""}
          </p>
        </div>
      </div>
      <div id="mais-filtros" className="mais-filtros" hidden={!maisAberto}>
        <div className="filtro">
          <label htmlFor="filtro-sexo">Sexo</label>
          <select id="filtro-sexo" value={mostrado.sexo ?? ""} disabled={desligado} onChange={(e) => trocar("sexo", e.target.value)}>
            <option value="">Todos</option>
            <option value="M">Macho</option>
            <option value="F">Fêmea</option>
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-local">Local</label>
          <select
            id="filtro-local"
            value={mostrado.local === null ? "" : String(mostrado.local)}
            disabled={desligado}
            onChange={(e) => trocar("local", e.target.value)}
          >
            <option value="">Todos</option>
            {(opcoes?.locais ?? []).map((l) => (
              <option key={l.id} value={String(l.id)}>
                {l.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="filtro">
          <label htmlFor="filtro-ordem">Ordenar por</label>
          <select
            id="filtro-ordem"
            value={`${mostrado.ordem}-${mostrado.dir}`}
            disabled={desligado}
            onChange={(e) => {
              const [ordem, dir] = e.target.value.split("-");
              ir(trocarFiltroAnimais(trocarFiltroAnimais({ ...mostrado, q: qEnviado }, "ordem", ordem), "dir", dir));
            }}
          >
            {ORDENS.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
