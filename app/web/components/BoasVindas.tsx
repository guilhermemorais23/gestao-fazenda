import Link from "next/link";
import { buscarSessao } from "../lib/api.ts";
import { SEM_PERMISSAO, TEXTOS, botaoComecar, passosDaTela } from "../lib/boasVindas.ts";
import type { TelaBoasVindas } from "../lib/boasVindas.ts";
import { perfilDaSessao } from "../lib/listaAnimais.ts";
import { ROTULO_VER_DEMO } from "../lib/modo.ts";
import type { NomeIcone } from "../lib/painel.ts";
import type { ContagensInicio } from "../lib/tipos.ts";
import Icone from "./Icone";
import BotaoModo from "./shell/BotaoModo";

const ICONE: Record<TelaBoasVindas, NomeIcone> = {
  visao: "inicio",
  animais: "rebanho",
  lotes: "lote",
  pesagens: "pesagem",
  estoque: "estoque",
  financeiro: "dinheiro",
};

/**
 * Boas-vindas de uma tela vazia da fazenda do cliente (Parte 11, D13): o que a tela faz, 3 passos,
 * o botão de começar (some para quem não pode cadastrar) e "Ver demonstração".
 */
export default async function BoasVindas({ tela, contagens }: { tela: TelaBoasVindas; contagens: ContagensInicio }) {
  const perfil = perfilDaSessao(await buscarSessao());
  const texto = TEXTOS[tela];
  const botao = botaoComecar(tela, perfil, contagens);
  const passos = passosDaTela(tela, perfil);
  return (
    <section className="boas-vindas" aria-labelledby="bv-titulo">
      <header className="bv-topo">
        <span className="bv-icone" aria-hidden="true">
          <Icone nome={ICONE[tela]} tamanho={28} />
        </span>
        <p className="bv-tela">{texto.nome}</p>
        <h1 id="bv-titulo">Bem-vindo à sua fazenda</h1>
        <p className="bv-o-que-faz">{texto.oQueFaz}</p>
      </header>

      <h2 className="bv-subtitulo">Primeiros passos</h2>
      <ol className="bv-passos">
        {passos.map((p, i) => (
          <li key={p.texto} className="bv-passo">
            <span className="bv-numero" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p>{p.texto}</p>
              {p.href && p.rotuloLink ? <Link href={p.href}>{p.rotuloLink}</Link> : null}
            </div>
          </li>
        ))}
      </ol>

      <div className="bv-acoes">
        {botao ? (
          <Link href={botao.href} className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            {botao.rotulo}
          </Link>
        ) : (
          <p className="bv-sem-permissao">{SEM_PERMISSAO}</p>
        )}
        <BotaoModo para="demo" className="botao botao-secundario">
          <Icone nome="olho" tamanho={18} />
          {ROTULO_VER_DEMO}
        </BotaoModo>
      </div>
      <p className="bv-nota">A demonstração mostra a Fazenda Horizonte, com dados de exemplo. Os seus dados e os dela nunca se misturam.</p>
    </section>
  );
}
