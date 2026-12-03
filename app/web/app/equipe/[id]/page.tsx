import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarFuncionario } from "../../../lib/api.ts";
import { idValido } from "../../../lib/lotes.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, numero } from "../../../lib/formato.ts";
import { avisoManejoSalvo, horas, hrefFuncionario } from "../../../lib/manejo.ts";
import { iniciais } from "../../../lib/menu.ts";
import { atividadesPendentes, pontoDoDia, textoPontoHoje } from "../../../lib/listaEquipe.ts";
import Icone from "../../../components/Icone";
import FormPonto from "../../../components/equipe/FormPonto";
import ListaDeAtividades from "../../../components/manejo/ListaDeAtividades";
import HistoricoAlteracoes from "../../../components/HistoricoAlteracoes";
import CardIndicador from "../../../components/visual/CardIndicador";
import Trilha from "../../../components/visual/Trilha";
import "../../animais/[codigo]/ficha.css";
import "../equipe.css";

export const metadata: Metadata = { title: "Funcionário — Fazenda Horizonte" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

const TRILHA = [{ rotulo: "Equipe", href: "/equipe" }, { rotulo: "Funcionário" }];

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Voltar() {
  return (
    <p className="fa-voltar">
      <Link href="/equipe" className="link-acao">
        ← Voltar para a equipe
      </Link>
    </p>
  );
}

// Ficha do funcionário no padrão das fichas do visual novo: trilha, cabeçalho com as iniciais e a
// etiqueta de status, "Registrar ponto" e "Editar", 4 cards e os painéis Dados, Atividades, Ponto
// (últimos 30 dias, com o FormPonto de sempre) e Histórico. params/searchParams são Promises.
export default async function FichaFuncionario({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const salvo = avisoManejoSalvo((await searchParams).salvo);
  const r = await buscarFuncionario(id);
  if (r && "naoEncontrado" in r) notFound();
  if (r === null) {
    return (
      <div className="pagina fa-pagina">
        <Trilha itens={TRILHA} />
        <Voltar />
        <h1>Funcionário</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const { funcionario: f, usuario, ponto, atividades, auditoria } = r.dados;
  const ativo = f.status === "ativo";
  const hoje = pontoDoDia(ponto.registros, ponto.fim);
  const pendentes = atividadesPendentes(atividades);
  return (
    <div className="pagina fa-pagina eqp-ficha">
      <Trilha itens={TRILHA} />
      <Voltar />
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}

      <header className="fa-topo">
        <div className="fa-foto" aria-hidden="true">
          <span className="eqp-avatar eqp-avatar-grande">{iniciais(f.nome)}</span>
        </div>
        <div className="fa-identidade">
          <div className="fa-titulo">
            <h1>{f.nome}</h1>
            <span className={`etiqueta ${ativo ? "etiqueta-lanc-pago" : "etiqueta-neutra"}`}>{ativo ? "Ativo" : "Inativo"}</span>
          </div>
          <p className="fa-nome">{f.funcao}</p>
          <ul className="fa-atributos" aria-label="Dados rápidos">
            <li>
              <Icone nome="configuracoes" tamanho={18} />
              <span>Acesso: {f.perfilRotulo}</span>
            </li>
            <li>
              <Icone nome="calendario" tamanho={18} />
              <span>{f.admissao ? `Admissão em ${data(f.admissao)}` : "Sem data de admissão"}</span>
            </li>
          </ul>
        </div>
        <div className="fa-acoes">
          {ativo ? (
            <Link href={`${hrefFuncionario(f.id)}#ponto`} className="botao botao-secundario fa-editar">
              <Icone nome="calendario" tamanho={16} /> Registrar ponto
            </Link>
          ) : null}
          <Link href={`${hrefFuncionario(f.id)}/editar`} className="botao botao-principal fa-editar">
            <Icone nome="lapis" tamanho={16} /> Editar
          </Link>
        </div>
      </header>

      <section className="grade-resumo" aria-label="Indicadores do funcionário">
        <CardIndicador icone="calendario" tom="verde" titulo="Horas no período" valor={horas(ponto.minutos)} sub={`${data(ponto.inicio)} a ${data(ponto.fim)}`} />
        <CardIndicador icone="tarefa" tom="azul" titulo="Dias com ponto" valor={numero(ponto.registros.length)} sub="no mesmo período" />
        <CardIndicador icone="inicio" tom="amarelo" titulo="Ponto hoje" valor={textoPontoHoje(hoje)} sub={data(ponto.fim)} />
        <CardIndicador icone="manejo" tom={pendentes > 0 ? "laranja" : "verde"} titulo="Atividades pendentes" valor={numero(pendentes)} sub={atividades.length === 1 ? "de 1 atividade" : `de ${numero(atividades.length)} atividades`} />
      </section>

      <div className="eqp-grade">
        <section className="vg-painel" aria-labelledby="t-dados">
          <h2 id="t-dados">Dados</h2>
          <dl className="lista-dados">
            <Dado rotulo="Telefone">{f.telefone ?? "—"}</Dado>
            <Dado rotulo="E-mail">{f.email ?? "—"}</Dado>
            <Dado rotulo="Admissão">{f.admissao ? data(f.admissao) : "—"}</Dado>
            <Dado rotulo="Usuário do sistema">{usuario ? `${usuario.login} (${usuario.perfil === "campo" ? "Campo/Operador" : "Administrador"})` : "Não entra no sistema"}</Dado>
            <Dado rotulo="Observações">{f.observacoes ?? "—"}</Dado>
          </dl>
        </section>
        <section className="vg-painel" id="atividades" aria-labelledby="t-ativ">
          <h2 id="t-ativ">Atividades</h2>
          <ListaDeAtividades atividades={atividades} vazio="Nenhuma atividade com este responsável." comResponsavel={false} />
        </section>
      </div>

      <section className="vg-painel" id="ponto" aria-labelledby="t-ponto">
        <h2 id="t-ponto">Ponto</h2>
        <p className="texto-suave eqp-sem-margem">
          {data(ponto.inicio)} a {data(ponto.fim)}: <strong>{horas(ponto.minutos)}</strong> em {ponto.registros.length} {ponto.registros.length === 1 ? "dia" : "dias"}.
        </p>
        {ativo ? <FormPonto url="/api/equipe/ponto" funcionarioId={f.id} hoje={ponto.fim} titulo={`Registrar ponto de ${f.nome}`} /> : null}
        {ponto.registros.length === 0 ? (
          <p className="lista-vazia">Nenhum registro no período.</p>
        ) : (
          <div className="tabela-rolavel eqp-tabela-ponto">
            <table className="tabela-financeiro tabela-ponto">
              <caption className="sr-only">Registros de ponto do período</caption>
              <thead>
                <tr>
                  <th scope="col">Dia</th>
                  <th scope="col">Entrada</th>
                  <th scope="col">Saída</th>
                  <th scope="col" className="num">
                    Horas
                  </th>
                </tr>
              </thead>
              <tbody>
                {ponto.registros.map((p) => (
                  <tr key={p.id}>
                    <td>{data(p.data)}</td>
                    <td>{p.entrada}</td>
                    <td>{p.saida ?? "—"}</td>
                    <td className="num">{horas(p.minutos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="vg-painel" aria-labelledby="t-hist">
        <h2 id="t-hist">Histórico de alterações</h2>
        <HistoricoAlteracoes registros={auditoria} formatar={(_c, x) => (x === null || x === undefined ? "—" : String(x))} vazio="Sem alterações desde o cadastro da demo." />
      </section>
    </div>
  );
}
