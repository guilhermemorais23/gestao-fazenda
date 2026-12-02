import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AVISO_LOGIN_SERVIDOR, contasDaTela, emProducao } from "../../lib/ambiente.ts";

export const metadata: Metadata = { title: "Ajuda — Fazenda Horizonte" };

// Ajuda (botão "Suporte" da barra lateral): como usar a demo, as contas fictícias, o roteiro e o
// contato de suporte, que é fictício e aparece como Simulação. Nada aqui envia mensagem.
export default async function Ajuda() {
  // Lê FAZENDA_PRODUCAO no pedido, não no build (Parte 10): no servidor, as senhas de demo não aparecem.
  await connection();
  const producao = emProducao();
  const [admin, campo] = contasDaTela(producao);
  return (
    <div className="pagina-ajuda">
      <header className="cabecalho">
        <h1>Ajuda e suporte</h1>
        <p className="texto-suave">Tudo o que você precisa para apresentar a demonstração da Fazenda Horizonte. Os dados são fictícios.</p>
      </header>

      <section className="vg-painel" aria-labelledby="t-usar">
        <h2 id="t-usar">Como usar a demo</h2>
        <ul className="lista-ajuda">
          <li>
            O menu à esquerda leva a cada assunto. <strong>Manejo</strong> e <strong>Financeiro</strong> abrem e fecham com os itens de dentro. No celular, o menu abre pelo botão ☰.
          </li>
          <li>
            A busca do topo encontra animais, lotes, produtos e lançamentos. Atalho: <kbd>Ctrl</kbd> + <kbd>K</kbd>. Use as setas para escolher e Enter para abrir.
          </li>
          <li>O sino mostra um ponto verde quando há alertas novos.</li>
          <li>Na Visão geral, o seletor de período (Últimos 30 dias) também tem os filtros de espécie e lote.</li>
          <li>
            O que ainda não existe aparece como <em>Simulação</em> ou <em>Futuro</em>, nunca como botão sem ação.
          </li>
        </ul>
      </section>

      <section className="vg-painel" aria-labelledby="t-contas">
        <h2 id="t-contas">Contas da demonstração</h2>
        <ul className="lista-ajuda">
          <li>
            <strong>{admin.perfil}</strong>: usuário <code>{admin.login}</code>
            {admin.senha ? (
              <>
                , senha <code>{admin.senha}</code>
              </>
            ) : null}
            . Vê tudo, inclusive o financeiro.
          </li>
          <li>
            <strong>{campo.perfil}</strong>: usuário <code>{campo.login}</code>
            {campo.senha ? (
              <>
                , senha <code>{campo.senha}</code>
              </>
            ) : null}
            . Registra pesagem, alimentação, manejo e atividades; não vê financeiro, compras, vendas nem equipe.
          </li>
        </ul>
        {producao ? <p className="texto-suave">{AVISO_LOGIN_SERVIDOR}</p> : null}
      </section>

      <section className="vg-painel" aria-labelledby="t-roteiro" id="roteiro">
        <h2 id="t-roteiro">Roteiro da demo (8 a 12 minutos)</h2>
        <p className="texto-suave">
          A versão completa, com as falas, está em <code>docs/roteiro-demo.md</code>.
        </p>
        <ol className="lista-ajuda">
          <li>
            <Link href="/">Visão geral</Link>: os cards, a composição do rebanho, o peso e os alertas do dia.
          </li>
          <li>
            <Link href="/animais">Animais</Link>: abrir a ficha de um animal e a linha do tempo.
          </li>
          <li>
            <Link href="/animais/entrada">Entrada de animal</Link>: a compra vira uma despesa só.
          </li>
          <li>
            <Link href="/pesagens/registrar">Registrar pesagem</Link> e ver o GMD na ficha.
          </li>
          <li>
            <Link href="/estoque">Estoque</Link>: entrada de ração e consumo pelo lote.
          </li>
          <li>
            <Link href="/manejo/sanidade">Sanidade</Link> e <Link href="/manejo/reproducao">Reprodução</Link>.
          </li>
          <li>
            <Link href="/financeiro">Financeiro</Link> e <Link href="/vendas">Vendas</Link> (só o administrador).
          </li>
          <li>
            <Link href="/configuracoes">Configurações e integrações</Link>: balança como pendente; RFID e offline como Futuro.
          </li>
        </ol>
      </section>

      <section className="vg-painel" aria-labelledby="t-suporte">
        <h2 id="t-suporte">
          Fale com o suporte <span className="etiqueta etiqueta-neutra">Simulação</span>
        </h2>
        <p>Contato fictício, só para a demonstração: nenhuma mensagem é enviada.</p>
        <ul className="lista-ajuda">
          <li>E-mail: suporte@fazendahorizonte.exemplo</li>
          <li>Telefone: (00) 0000-0000</li>
          <li>Atendimento: segunda a sexta, das 8h às 18h</li>
        </ul>
      </section>
    </div>
  );
}
