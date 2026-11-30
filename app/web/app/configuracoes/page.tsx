import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarConfiguracoes, buscarSessao } from "../../lib/api.ts";
import { dataHora } from "../../lib/animais.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Configurações — Fazenda Horizonte" };

// Configurações e integrações (Parte 9, spec 20 e 21). Só leitura: nada aqui finge
// uma integração que não existe. Cada uma mostra a situação real e o que se usa hoje.
export default async function Configuracoes() {
  await connection();
  const [c, sessao] = await Promise.all([buscarConfiguracoes(), buscarSessao()]);
  if (c === null) {
    return (
      <div className="pagina">
        <BotaoVoltar />
        <h1>Configurações e integrações</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const eu = sessao?.usuario ?? null;
  const f = c.fazenda;
  return (
    <div className="pagina pagina-config">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-titulo">
          <h1>Configurações e integrações</h1>
          <span className="selo">DADOS FICTÍCIOS</span>
        </div>
        <p className="texto-suave">Dados da fazenda, situação de cada integração, perfis de acesso e regras dos alertas. Nesta demo, tudo aqui é só para consulta.</p>
      </header>

      <section className="bloco" aria-labelledby="t-fazenda">
        <h2 id="t-fazenda">Fazenda</h2>
        {f ? (
          <dl className="grade-config">
            <div>
              <dt>Nome</dt>
              <dd>{f.nome} (fictícia)</dd>
            </div>
            <div>
              <dt>Município</dt>
              <dd>
                {f.municipio} / {f.uf}
              </dd>
            </div>
            <div>
              <dt>Área</dt>
              <dd>{numero(f.areaHa)} ha</dd>
            </div>
            <div>
              <dt>Dados da demo gerados em</dt>
              <dd>{data(f.dataReferencia)}</dd>
            </div>
            <div>
              <dt>Animais ativos</dt>
              <dd>{numero(c.numeros.animaisAtivos)}</dd>
            </div>
            <div>
              <dt>Locais em uso</dt>
              <dd>{numero(c.numeros.locais)}</dd>
            </div>
            <div>
              <dt>Funcionários ativos</dt>
              <dd>{numero(c.numeros.funcionariosAtivos)}</dd>
            </div>
            <div>
              <dt>Usuários com login</dt>
              <dd>{numero(c.numeros.usuarios)}</dd>
            </div>
          </dl>
        ) : (
          <p className="lista-vazia">Fazenda não cadastrada.</p>
        )}
        <p className="bloco-nota">Editar os dados da fazenda: <em>Futuro</em>.</p>
      </section>

      <section className="bloco" aria-labelledby="t-integracoes">
        <h2 id="t-integracoes">Integrações</h2>
        <p className="bloco-descricao">Nenhuma integração está ligada nesta demo. Cada cartão diz o que falta e o que se usa no lugar hoje.</p>
        <ul className="grade-integracoes">
          {c.integracoes.map((i) => (
            <li key={i.chave} className="cartao-integracao" data-situacao={i.situacao}>
              <p className="item-linha-etiqueta">
                <strong>{i.titulo}</strong>
                <span className={`etiqueta ${i.situacao === "descoberta" ? "etiqueta-alerta" : "etiqueta-neutra"}`}>{i.rotuloSituacao}</span>
              </p>
              <p className="texto-suave">{i.descricao}</p>
              <p className="cartao-integracao-hoje">
                <span className="mudanca-campo">Hoje:</span> {i.hoje}
              </p>
              {i.link ? (
                <p>
                  <Link href={i.link.href} className="link-acao">
                    {i.link.rotulo}
                  </Link>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="bloco" aria-labelledby="t-perfis">
        <h2 id="t-perfis">Perfis de acesso</h2>
        <p className="bloco-descricao">
          {eu ? `Você entrou como ${eu.nome}, perfil ${eu.perfil === "campo" ? "Campo/Operador" : "Administrador"}. ` : ""}A sessão dura {c.sessaoHoras} horas. Criar usuários e trocar senha: <em>Futuro</em>.
        </p>
        <div className="tabela-rolavel">
          <table className="tabela-financeiro tabela-permissoes">
            <thead>
              <tr>
                <th scope="col">Área</th>
                {c.perfis.map((p) => (
                  <th key={p.valor} scope="col">
                    {p.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.permissoes.map((p) => (
                <tr key={p.area}>
                  <th scope="row">{p.area}</th>
                  <td>{p.administrador}</td>
                  <td>{p.campo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bloco" aria-labelledby="t-regras">
        <h2 id="t-regras">Regras dos alertas</h2>
        <ul className="lista lista-regras">
          <li>Estoque: alerta quando o saldo do produto fica abaixo do mínimo cadastrado; resolve sozinho quando volta.</li>
          <li>Vacina, vermifugação e manejo: alerta na próxima data marcada no registro.</li>
          <li>Parto: alerta na previsão de parto do diagnóstico de prenhez.</li>
          <li>Pesagem: animal sem pesagem há mais de {c.regras.diasSemPesagem} dias.</li>
          <li>Atividade: pendente com a data já passada.</li>
          {eu?.perfil !== "campo" ? <li>Despesas: total do mês acima de {moeda(c.regras.limiteDespesaMesCentavos)}.</li> : null}
        </ul>
        <p className="bloco-nota">
          Mudar os limites pela tela: <em>Futuro</em>. <Link href="/alertas">Ver alertas</Link>
        </p>
      </section>

      {c.historico ? (
        <section className="bloco" aria-labelledby="t-historico">
          <h2 id="t-historico">Últimas alterações</h2>
          <p className="bloco-descricao">Toda alteração fica no histórico, com usuário e data. {c.totalHistorico === 1 ? "1 registro" : `${numero(c.totalHistorico ?? 0)} registros`} no total; aqui, os 15 mais novos.</p>
          {c.historico.length === 0 ? (
            <p className="lista-vazia">Nenhuma alteração desde o reset da demo.</p>
          ) : (
            <ol className="lista">
              {c.historico.map((h) => (
                <li key={h.id} className="item-linha">
                  <span>
                    <strong>{h.entidadeRotulo}</strong> nº {h.registroId} · {h.acaoRotulo.toLowerCase()}
                  </span>
                  <span className="item-meta">
                    {dataHora(h.dataHora)} · {h.usuario}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </div>
  );
}
