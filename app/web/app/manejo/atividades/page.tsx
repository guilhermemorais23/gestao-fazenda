import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarAtividades, buscarSessao } from "../../../lib/api.ts";
import { numero } from "../../../lib/formato.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { avisoManejoSalvo, lerStatusAtividade } from "../../../lib/manejo.ts";
import FiltrosUrl from "../../../components/FiltrosUrl";
import ListaDeAtividades from "../../../components/manejo/ListaDeAtividades";
import FormPonto from "../../../components/equipe/FormPonto";
import BotaoVoltar from "../../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Atividades — Fazenda Horizonte" };

// Atividades da equipe (Parte 8, spec 16): o que fazer no campo, por quem, e o que já foi feito.
// A atividade pendente com data passada vira alerta.
export default async function Atividades({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const p = await searchParams;
  const status = lerStatusAtividade(p.status);
  const salvo = avisoManejoSalvo(p.salvo);
  const [lista, sessao] = await Promise.all([buscarAtividades(status), buscarSessao()]);
  const eu = sessao?.usuario ?? null;
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Atividades</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/manejo/atividades/nova" className="botao botao-principal">
              Nova atividade
            </Link>
          </div>
        </div>
        <p className="texto-suave">Tarefas da equipe no campo. Concluir uma atividade atrasada resolve o alerta dela.</p>
        <FiltrosUrl
          base="/manejo/atividades"
          campos={[
            {
              nome: "status",
              rotulo: "Mostrar",
              valor: status ?? "",
              opcoes: [
                { valor: "", rotulo: "Todas" },
                { valor: "pendente", rotulo: "Pendentes" },
                { valor: "concluida", rotulo: "Concluídas" },
              ],
            },
          ]}
        />
      </header>
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards grade-contagem" aria-label="Resumo das atividades">
            <div className="card">
              <h3>Pendentes</h3>
              <p className="card-valor">{numero(lista.resumo.pendentes)}</p>
              <p className="card-aux">{lista.resumo.hoje === 1 ? "1 para hoje" : `${lista.resumo.hoje} para hoje`}</p>
            </div>
            <div className="card">
              <h3>Atrasadas</h3>
              <p className="card-valor">{numero(lista.resumo.atrasadas)}</p>
              <p className="card-aux">pendentes com data passada</p>
            </div>
            <div className="card">
              <h3>Concluídas</h3>
              <p className="card-valor">{numero(lista.resumo.concluidas)}</p>
            </div>
          </section>
          {eu?.funcionarioId ? (
            <section className="bloco" aria-labelledby="t-meu-ponto">
              <h2 id="t-meu-ponto">Meu ponto</h2>
              <p className="bloco-descricao">{eu.nome}: registre a entrada ao chegar e a saída ao terminar o dia.</p>
              <FormPonto url="/api/ponto/meu" funcionarioId={null} hoje={lista.hoje} titulo="Registrar meu ponto" />
            </section>
          ) : null}
          <section className="bloco" aria-labelledby="t-atividades">
            <h2 id="t-atividades">{status === "concluida" ? "Concluídas" : status === "pendente" ? "Pendentes" : "Todas as atividades"}</h2>
            <ListaDeAtividades atividades={lista.atividades} vazio="Nenhuma atividade com esse filtro." />
          </section>
        </>
      )}
    </div>
  );
}
