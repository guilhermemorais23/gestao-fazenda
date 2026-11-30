import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarFuncionario } from "../../../lib/api.ts";
import { idValido } from "../../../lib/lotes.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data } from "../../../lib/formato.ts";
import { avisoManejoSalvo, horas } from "../../../lib/manejo.ts";
import FormPonto from "../../../components/equipe/FormPonto";
import ListaDeAtividades from "../../../components/manejo/ListaDeAtividades";
import HistoricoAlteracoes from "../../../components/HistoricoAlteracoes";

export const metadata: Metadata = { title: "Funcionário — Fazenda Horizonte" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Ficha do funcionário: dados, ponto dos últimos 30 dias (com registro) e atividades.
export default async function FichaFuncionario({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const salvo = avisoManejoSalvo((await searchParams).salvo);
  const r = await buscarFuncionario(id);
  if (r && "naoEncontrado" in r) notFound();
  if (r === null) {
    return (
      <div className="pagina">
        <h1>Funcionário</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const { funcionario: f, usuario, ponto, atividades, auditoria } = r.dados;
  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/equipe" className="link-acao">
          ← Voltar para a equipe
        </Link>
      </p>
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>{f.nome}</h1>
            <span className={`etiqueta ${f.status === "ativo" ? "etiqueta-lanc-pago" : "etiqueta-neutra"}`}>{f.status === "ativo" ? "Ativo" : "Inativo"}</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href={`/equipe/${f.id}/editar`} className="botao botao-principal">
              Editar
            </Link>
          </div>
        </div>
        <p className="texto-suave">
          {f.funcao} · acesso: {f.perfilRotulo}
        </p>
      </header>
      <section className="bloco" aria-labelledby="t-dados">
        <h2 id="t-dados">Dados</h2>
        <dl className="lista-dados">
          <Dado rotulo="Telefone">{f.telefone ?? "—"}</Dado>
          <Dado rotulo="E-mail">{f.email ?? "—"}</Dado>
          <Dado rotulo="Admissão">{f.admissao ? data(f.admissao) : "—"}</Dado>
          <Dado rotulo="Usuário do sistema">{usuario ? `${usuario.login} (${usuario.perfil === "campo" ? "Campo/Operador" : "Administrador"})` : "Não entra no sistema"}</Dado>
          <Dado rotulo="Observações">{f.observacoes ?? "—"}</Dado>
        </dl>
      </section>
      <section className="bloco" id="ponto" aria-labelledby="t-ponto">
        <h2 id="t-ponto">Ponto</h2>
        <p className="bloco-descricao">
          {data(ponto.inicio)} a {data(ponto.fim)}: <strong>{horas(ponto.minutos)}</strong> em {ponto.registros.length} {ponto.registros.length === 1 ? "dia" : "dias"}.
        </p>
        {f.status === "ativo" ? <FormPonto url="/api/equipe/ponto" funcionarioId={f.id} hoje={ponto.fim} titulo={`Registrar ponto de ${f.nome}`} /> : null}
        {ponto.registros.length === 0 ? (
          <p className="lista-vazia">Nenhum registro no período.</p>
        ) : (
          <div className="tabela-rolavel">
            <table className="tabela-financeiro tabela-ponto">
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
      <section className="bloco" aria-labelledby="t-ativ">
        <h2 id="t-ativ">Atividades</h2>
        <ListaDeAtividades atividades={atividades} vazio="Nenhuma atividade com este responsável." comResponsavel={false} />
      </section>
      <section className="bloco" aria-labelledby="t-hist">
        <h2 id="t-hist">Histórico de alterações</h2>
        <HistoricoAlteracoes registros={auditoria} formatar={(_c, x) => (x === null || x === undefined ? "—" : String(x))} vazio="Sem alterações desde o cadastro da demo." />
      </section>
    </div>
  );
}
