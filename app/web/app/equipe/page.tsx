import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarEquipe } from "../../lib/api.ts";
import { data, numero } from "../../lib/formato.ts";
import { horas, hrefFuncionario } from "../../lib/manejo.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Equipe — Fazenda Horizonte" };

// Equipe (Parte 8, spec 16): funcionários, função, perfil de acesso, ponto da semana e atividades
// pendentes de cada um. Só o Administrador abre esta tela.
export default async function Equipe() {
  await connection();
  const e = await buscarEquipe();
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Equipe</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/equipe/novo" className="botao botao-principal">
              Cadastrar funcionário
            </Link>
          </div>
        </div>
        <p className="texto-suave">Funcionários, ponto simplificado e atividades. Quem sai fica inativo, nunca é apagado.</p>
      </header>
      <VazioSimples tela="equipe" />
      {e === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo da equipe">
            <div className="card">
              <h3>Funcionários ativos</h3>
              <p className="card-valor">{numero(e.funcionarios.filter((f) => f.status === "ativo").length)}</p>
            </div>
            <div className="card">
              <h3>No trabalho hoje</h3>
              <p className="card-valor">{numero(e.funcionarios.filter((f) => f.pontoHoje && !f.pontoHoje.saida).length)}</p>
              <p className="card-aux">com entrada e sem saída</p>
            </div>
            <div className="card">
              <h3>Horas na semana</h3>
              <p className="card-valor">{horas(e.funcionarios.reduce((s, f) => s + f.minutosSemana, 0))}</p>
              <p className="card-aux">
                {data(e.periodoPonto.inicio)} a {data(e.periodoPonto.fim)}
              </p>
            </div>
          </section>
          <section className="bloco" aria-labelledby="t-func">
            <h2 id="t-func">Funcionários</h2>
            <ul className="cartoes-animais cartoes-equipe">
              {e.funcionarios.map((f) => (
                <li key={f.id} className="cartao-animal" data-cancelado={f.status === "inativo" || undefined}>
                  <p className="item-linha-etiqueta">
                    <strong>
                      <Link href={hrefFuncionario(f.id)}>{f.nome}</Link>
                    </strong>
                    <span className={`etiqueta ${f.status === "ativo" ? "etiqueta-lanc-pago" : "etiqueta-neutra"}`}>{f.status === "ativo" ? "Ativo" : "Inativo"}</span>
                  </p>
                  <p className="item-meta">
                    {f.funcao} · acesso: {f.perfilRotulo}
                  </p>
                  <p className="item-meta">
                    Semana: {horas(f.minutosSemana)} em {f.diasSemana} {f.diasSemana === 1 ? "dia" : "dias"} · hoje:{" "}
                    {f.pontoHoje ? `entrou ${f.pontoHoje.entrada}${f.pontoHoje.saida ? `, saiu ${f.pontoHoje.saida}` : ""}` : "sem ponto"}
                  </p>
                  <p className="item-meta">{f.atividadesPendentes === 1 ? "1 atividade pendente" : `${f.atividadesPendentes} atividades pendentes`}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="bloco" aria-labelledby="t-ponto">
            <h2 id="t-ponto">Registrar ponto</h2>
            <p className="bloco-descricao">Escolha o funcionário na ficha dele para registrar a entrada e a saída. {e.nota}</p>
            <ul className="lista">
              {e.funcionarios
                .filter((f) => f.status === "ativo")
                .map((f) => (
                  <li key={f.id} className="item-linha">
                    <Link href={`${hrefFuncionario(f.id)}#ponto`}>{f.nome}</Link>
                    <span className="texto-suave">{f.pontoHoje ? `hoje ${f.pontoHoje.entrada}–${f.pontoHoje.saida ?? "…"}` : "sem ponto hoje"}</span>
                  </li>
                ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

