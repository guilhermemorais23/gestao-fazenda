import Link from "next/link";
import { data, moeda } from "../../../lib/formato.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import type { FichaAnimal } from "../../../lib/tipos.ts";
import { Painel, Vazio } from "./Comum";

const qtd = (n: number, unidade: string) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${unidade}`;

// Alimentação: cada fornecimento ao lote em que o animal estava NAQUELE dia, com a parte dele
// (quantidade e custo divididos pelos animais do lote no dia). R$ só para o administrador.
export default function AbaAlimentacao({ f, admin }: { f: FichaAnimal; admin: boolean }) {
  const al = f.alimentacao;
  if (!al) {
    return (
      <Painel titulo="Alimentação" id="t-alim" icone="lista">
        <Vazio>A API não mandou os fornecimentos deste animal. Atualize a API da demo.</Vazio>
      </Painel>
    );
  }
  const lotes = new Set(al.itens.map((x) => x.loteId)).size;
  return (
    <div className="fa-coluna">
      <div className="fa-mini-cards">
        <div className="fa-mini">
          <span className="fa-mini-rotulo">Fornecimentos</span>
          <span className="fa-mini-valor">{al.itens.length}</span>
        </div>
        {al.totalPorUnidade.map((t) => (
          <div className="fa-mini" key={t.unidade}>
            <span className="fa-mini-rotulo">Consumo estimado</span>
            <span className="fa-mini-valor">{qtd(t.quantidade, t.unidade)}</span>
          </div>
        ))}
        <div className="fa-mini">
          <span className="fa-mini-rotulo">Lotes</span>
          <span className="fa-mini-valor">{lotes}</span>
        </div>
        {admin ? (
          <div className="fa-mini">
            <span className="fa-mini-rotulo">Custo estimado</span>
            <span className="fa-mini-valor">{moeda(al.custoTotalCentavos)}</span>
          </div>
        ) : null}
      </div>

      <Painel titulo="Fornecimentos ao animal" id="t-alim" icone="lista">
        {al.itens.length === 0 ? (
          <Vazio>Nenhum fornecimento ao lote enquanto o animal estava nele.</Vazio>
        ) : (
          <div className="tabela-rolavel">
            <table className="tabela-dados fa-tabela">
              <caption className="sr-only">Fornecimentos de ração e insumos ao lote do animal, do mais novo para o mais antigo</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Lote</th>
                  <th scope="col">Produto</th>
                  <th scope="col" className="col-num">Ao lote</th>
                  <th scope="col" className="col-num">Animais</th>
                  <th scope="col" className="col-num">Parte do animal</th>
                  {admin ? (
                    <th scope="col" className="col-num">
                      Custo do animal
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {al.itens.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{data(x.data)}</th>
                    <td className="col-texto">
                      <Link href={hrefLote(x.loteId)}>{x.loteNome}</Link>
                    </td>
                    <td className="col-texto">{x.produto}</td>
                    <td>{qtd(x.quantidadeLote, x.unidade)}</td>
                    <td>{x.animaisNoLote}</td>
                    <td>{qtd(x.quantidadeAnimal, x.unidade)}</td>
                    {admin ? <td>{moeda(x.custoAnimalCentavos)}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="fa-nota">{al.nota}</p>
      </Painel>
    </div>
  );
}
