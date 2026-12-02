import Link from "next/link";
import type { ReactNode } from "react";
import { contasDaTela, notaContas, textoReset } from "../../lib/ambiente.ts";
import { ROTULO_ESPECIE, ROTULO_SEXO, dataHora } from "../../lib/animais.ts";
import { etiquetasDoPerfil, hrefAbaConfig, regrasDosAlertas, textoRegistros } from "../../lib/configuracoes.ts";
import { data, numero } from "../../lib/formato.ts";
import type { Configuracoes, Especie, OpcoesAnimais, OpcoesEstoque, OpcoesFinanceiro, Perfil, Usuario } from "../../lib/tipos.ts";
import Icone from "../Icone";
import IconeFicha from "../animais/ficha/IconeFicha";
import { Dado, EtiquetaAcesso, PainelCfg, Selo } from "./Comum";

const ROTULO_PERFIL: Record<Perfil, string> = { administrador: "Administrador", campo: "Campo/Operador" };

// Ícone de cada integração (a API manda a chave); outra chave nova cai na engrenagem.
const ICONE_INTEGRACAO: Record<string, ReactNode> = {
  balanca: <Icone nome="pesagem" tamanho={20} />,
  rfid: <IconeFicha nome="brinco" tamanho={20} />,
  mensagens: <Icone nome="sino" tamanho={20} />,
  offline: <Icone nome="atualizar" tamanho={20} />,
  pdf: <Icone nome="relatorio" tamanho={20} />,
};

/* ---------- Fazenda ---------- */
export function SecaoFazenda({ c, admin }: { c: Configuracoes; admin: boolean }) {
  const f = c.fazenda;
  return (
    <div className="cfg-grade">
      <PainelCfg titulo="Dados da fazenda" id="t-fazenda" icone={<Icone nome="colinas" tamanho={20} />} extra={<Selo tom="futuro">Editar: Futuro</Selo>}>
        {f ? (
          <dl className="cfg-dados">
            {/* Parte 11 (D8): a fazenda do cliente não é fictícia e pode não ter município nem área. */}
            <Dado rotulo="Nome">
              {f.nome}
              {f.ficticio ? " (fictícia)" : ""}
            </Dado>
            <Dado rotulo="Município">{f.municipio ? `${f.municipio}${f.uf ? ` / ${f.uf}` : ""}` : "—"}</Dado>
            <Dado rotulo="Área">{f.areaHa === null ? "—" : `${numero(f.areaHa)} ha`}</Dado>
            <Dado rotulo={f.ficticio ? "Dados da demo gerados em" : "Data de referência"}>{data(f.dataReferencia)}</Dado>
          </dl>
        ) : (
          <p className="cfg-vazio">Fazenda não cadastrada.</p>
        )}
      </PainelCfg>

      <PainelCfg titulo="Números da fazenda" id="t-numeros" icone={<Icone nome="rebanho" tamanho={20} />} tom="azul">
        <dl className="cfg-dados">
          <Dado rotulo="Animais ativos">
            <Link href="/animais">{numero(c.numeros.animaisAtivos)}</Link>
          </Dado>
          <Dado rotulo="Locais em uso">
            <Link href="/locais">{numero(c.numeros.locais)}</Link>
          </Dado>
          <Dado rotulo="Funcionários ativos">{admin ? <Link href="/equipe">{numero(c.numeros.funcionariosAtivos)}</Link> : numero(c.numeros.funcionariosAtivos)}</Dado>
          <Dado rotulo="Usuários com login">
            <Link href={hrefAbaConfig("usuarios")} scroll={false}>
              {numero(c.numeros.usuarios)}
            </Link>
          </Dado>
        </dl>
      </PainelCfg>
    </div>
  );
}

/* ---------- Usuários e perfis ---------- */
export function SecaoUsuarios({ c, eu }: { c: Configuracoes; eu: Usuario | null }) {
  return (
    <div className="cfg-pilha">
      <PainelCfg titulo="Sua sessão" id="t-sessao" icone={<Icone nome="olho" tamanho={20} />} extra={<Selo tom="futuro">Criar usuários e trocar senha: Futuro</Selo>}>
        <dl className="cfg-dados">
          <Dado rotulo="Usuário">{eu ? `${eu.nome} (${eu.login})` : "Sem sessão aberta"}</Dado>
          <Dado rotulo="Perfil">{eu ? ROTULO_PERFIL[eu.perfil] : "—"}</Dado>
          <Dado rotulo="Duração da sessão">{c.sessaoHoras} horas</Dado>
          <Dado rotulo="Usuários com login">{numero(c.numeros.usuarios)}</Dado>
        </dl>
        <p className="cfg-nota">
          As contas fictícias e as senhas estão em{" "}
          <Link href={hrefAbaConfig("demo")} className="link-acao" scroll={false}>
            Sobre a demo
          </Link>
          .
        </p>
      </PainelCfg>

      <div className="cfg-grade">
        {c.perfis.map((p) => {
          const perfil: Perfil = p.valor === "campo" ? "campo" : "administrador";
          const etiquetas = etiquetasDoPerfil(c.permissoes, perfil);
          return (
            <PainelCfg
              key={p.valor}
              titulo={p.rotulo}
              id={`t-perfil-${p.valor}`}
              icone={perfil === "campo" ? <Icone nome="pesagem" tamanho={20} /> : <Icone nome="configuracoes" tamanho={20} />}
              tom={perfil === "campo" ? "amarelo" : "verde"}
              extra={eu?.perfil === perfil ? <Selo>Você</Selo> : null}
            >
              <p className="cfg-texto">{perfil === "campo" ? "Registra o dia a dia do campo. Não vê valores em R$." : "Vê tudo, inclusive o financeiro, e altera os cadastros."}</p>
              <dl className="cfg-dados">
                {etiquetas.map((e) => (
                  <Dado key={e.area} rotulo={e.area}>
                    <EtiquetaAcesso nivel={e.nivel}>{e.texto}</EtiquetaAcesso>
                  </Dado>
                ))}
              </dl>
            </PainelCfg>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Categorias ---------- */
type DadosCategorias = { animais: OpcoesAnimais | null; estoque: OpcoesEstoque | null; financeiro: OpcoesFinanceiro | null };

function Chips({ itens }: { itens: { chave: string; rotulo: string; nota?: string | null }[] }) {
  if (itens.length === 0) return <p className="cfg-vazio">Nenhuma categoria.</p>;
  return (
    <ul className="cfg-chips">
      {itens.map((i) => (
        <li key={i.chave} className="cfg-chip">
          {i.rotulo}
          {i.nota ? <span className="cfg-chip-nota"> · {i.nota}</span> : null}
        </li>
      ))}
    </ul>
  );
}

const ICONE_ESPECIE: Record<Especie, "bovino" | "ovino" | "equino"> = { bovino: "bovino", ovino: "ovino", equino: "equino" };

export function SecaoCategorias({ d, admin }: { d: DadosCategorias; admin: boolean }) {
  const especies = Object.keys(ROTULO_ESPECIE) as Especie[];
  return (
    <div className="cfg-pilha">
      <p className="cfg-intro">
        Categorias em uso nos cadastros. Para criar uma nova, use <strong>+ Nova categoria</strong> no campo Categoria do cadastro (animal, produto ou lançamento). Renomear ou
        excluir: <Selo tom="futuro">Futuro</Selo>
      </p>
      {d.animais === null && d.estoque === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar as categorias. A API está ligada?
        </p>
      ) : null}
      <div className="cfg-grade cfg-grade-3">
        {d.animais
          ? especies.map((e) => (
              <PainelCfg key={e} titulo={`Animais: ${ROTULO_ESPECIE[e].toLowerCase()}s`} id={`t-cat-${e}`} icone={<Icone nome={ICONE_ESPECIE[e]} tamanho={20} />}>
                <Chips
                  itens={(d.animais?.categoriasPorEspecie[e] ?? []).map((c) => ({
                    chave: c.valor,
                    rotulo: c.rotulo,
                    nota: c.sexo === null ? "criada na demo" : ROTULO_SEXO[c.sexo],
                  }))}
                />
              </PainelCfg>
            ))
          : null}
        {d.estoque ? (
          <PainelCfg titulo="Produtos do estoque" id="t-cat-produtos" icone={<Icone nome="estoque" tamanho={20} />} tom="azul">
            <Chips itens={d.estoque.categorias.map((c) => ({ chave: c.valor, rotulo: c.rotulo }))} />
          </PainelCfg>
        ) : null}
        {admin && d.financeiro ? (
          <>
            <PainelCfg titulo="Receitas" id="t-cat-receitas" icone={<Icone nome="dinheiro" tamanho={20} />}>
              <Chips itens={d.financeiro.categorias.receita.map((c) => ({ chave: c.valor, rotulo: c.rotulo, nota: c.manual ? "criada na demo" : null }))} />
            </PainelCfg>
            <PainelCfg titulo="Despesas" id="t-cat-despesas" icone={<Icone nome="dinheiro" tamanho={20} />} tom="laranja">
              <Chips itens={d.financeiro.categorias.despesa.map((c) => ({ chave: c.valor, rotulo: c.rotulo, nota: c.manual ? "criada na demo" : null }))} />
            </PainelCfg>
          </>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Integrações ---------- */
export function SecaoIntegracoes({ c }: { c: Configuracoes }) {
  return (
    <div className="cfg-pilha">
      <p className="cfg-intro">Nenhuma integração está ligada nesta demo. Cada cartão diz o que falta e o que se usa no lugar hoje.</p>
      <div className="cfg-grade cfg-grade-3">
        {c.integracoes.map((i) => (
          <PainelCfg
            key={i.chave}
            titulo={i.titulo}
            id={`t-int-${i.chave}`}
            icone={ICONE_INTEGRACAO[i.chave] ?? <Icone nome="configuracoes" tamanho={20} />}
            tom={i.situacao === "descoberta" ? "amarelo" : "azul"}
            className="cfg-integracao"
            extra={<Selo tom={i.situacao === "descoberta" ? "pendente" : "futuro"}>{i.rotuloSituacao}</Selo>}
          >
            <p className="cfg-texto">{i.descricao}</p>
            <dl className="cfg-dados">
              <Dado rotulo="Hoje">{i.hoje}</Dado>
            </dl>
            {i.link ? (
              <p className="cfg-rodape">
                <Link href={i.link.href} className="link-acao">
                  {i.link.rotulo} →
                </Link>
              </p>
            ) : null}
          </PainelCfg>
        ))}
      </div>
    </div>
  );
}

/* ---------- Regras dos alertas ---------- */
export function SecaoAlertas({ c, perfil }: { c: Configuracoes; perfil: Perfil }) {
  return (
    <PainelCfg
      titulo="Quando o sistema avisa"
      id="t-regras"
      icone={<Icone nome="alerta" tamanho={20} />}
      tom="amarelo"
      extra={
        <>
          <Selo tom="futuro">Mudar os limites: Futuro</Selo>
          <Link href="/alertas" className="link-acao">
            Ver alertas →
          </Link>
        </>
      }
    >
      <dl className="cfg-dados cfg-dados-longos">
        {regrasDosAlertas(c.regras, perfil).map((r) => (
          <Dado key={r.assunto} rotulo={r.assunto}>
            {r.regra}
          </Dado>
        ))}
      </dl>
    </PainelCfg>
  );
}

/* ---------- Histórico (só Administrador) ---------- */
export function SecaoHistorico({ c }: { c: Configuracoes }) {
  const h = c.historico ?? [];
  return (
    <PainelCfg titulo="Últimas alterações" id="t-historico" icone={<IconeFicha nome="relogio" tamanho={20} />} tom="azul">
      <p className="cfg-texto">
        Toda alteração fica no histórico, com usuário e data. {textoRegistros(c.totalHistorico ?? 0)} no total; aqui, os 15 mais novos.
      </p>
      {h.length === 0 ? (
        <p className="cfg-vazio">Nenhuma alteração desde o reset da demo.</p>
      ) : (
        <ol className="cfg-historico">
          {h.map((x) => (
            <li key={x.id}>
              <span>
                <strong>{x.entidadeRotulo}</strong> nº {x.registroId} · {x.acaoRotulo.toLowerCase()}
              </span>
              <span className="cfg-meta">
                {dataHora(x.dataHora)} · {x.usuario}
              </span>
            </li>
          ))}
        </ol>
      )}
    </PainelCfg>
  );
}

/* ---------- Sobre a demo ---------- */
// No servidor (producao, Parte 10): sem o comando de reset e sem as senhas de demo.
export function SecaoDemo({ c, versao, producao }: { c: Configuracoes; versao: string; producao: boolean }) {
  const reset = textoReset(producao);
  const contas = contasDaTela(producao);
  return (
    <div className="cfg-grade">
      <PainelCfg titulo="Versão" id="t-versao" icone={<Icone nome="configuracoes" tamanho={20} />}>
        <dl className="cfg-dados">
          <Dado rotulo="Sistema">Fazenda Horizonte (demonstração)</Dado>
          <Dado rotulo="Versão">{versao}</Dado>
          <Dado rotulo="Dados">Fictícios</Dado>
          <Dado rotulo="Gerados em">{c.fazenda ? data(c.fazenda.dataReferencia) : "—"}</Dado>
        </dl>
      </PainelCfg>

      <PainelCfg titulo="Recriar a demo" id="t-reset" icone={<Icone nome="atualizar" tamanho={20} />} tom="amarelo" extra={<Selo>Instrução</Selo>}>
        <p className="cfg-texto">{reset.texto}</p>
        {reset.pasta && reset.comando ? (
          <dl className="cfg-dados">
            <Dado rotulo="Pasta">
              <code>{reset.pasta}</code>
            </Dado>
            <Dado rotulo="Comando">
              <code>{reset.comando}</code>
            </Dado>
          </dl>
        ) : null}
      </PainelCfg>

      <PainelCfg titulo="Contas da demonstração" id="t-contas" icone={<Icone nome="olho" tamanho={20} />} tom="azul" extra={<Selo>{producao ? "Logins" : "Fictícias"}</Selo>}>
        <dl className="cfg-dados">
          {contas.map((conta) => (
            <Dado key={conta.login} rotulo={conta.perfil}>
              <code>{conta.login}</code>
              {conta.senha ? (
                <>
                  {" "}
                  / <code>{conta.senha}</code>
                </>
              ) : null}
            </Dado>
          ))}
        </dl>
        <p className="cfg-nota">{notaContas(producao)}</p>
      </PainelCfg>

      <PainelCfg titulo="Ajuda" id="t-ajuda" icone={<Icone nome="ajuda" tamanho={20} />}>
        <p className="cfg-texto">Como usar a demo, o roteiro da apresentação e o contato de suporte.</p>
        <p className="cfg-rodape">
          <Link href="/ajuda" className="link-acao">
            Abrir a ajuda →
          </Link>{" "}
          <Link href="/ajuda#roteiro" className="link-acao">
            Roteiro da demo →
          </Link>
        </p>
      </PainelCfg>
    </div>
  );
}
