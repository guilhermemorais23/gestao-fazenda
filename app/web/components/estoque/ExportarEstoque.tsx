"use client";

import Icone from "../Icone";
import { baixarArquivo } from "../animais/baixarArquivo.ts";
import { hojeLocal } from "../../lib/formato.ts";
import { csvEstoque, nomeArquivoCsvEstoque } from "../../lib/listaEstoque.ts";
import type { ProdutoDaListaEstoque } from "../../lib/tipos.ts";

// "Exportar": o CSV dos itens com a aba, a busca e o filtro da tela (todas as páginas).
// Colunas de R$ só para quem vê dinheiro (o Campo recebe a lista já sem valores da API).
export default function ExportarEstoque({ itens, comValores }: { itens: ProdutoDaListaEstoque[]; comValores: boolean }) {
  return (
    <button
      type="button"
      className="botao botao-secundario"
      disabled={itens.length === 0}
      title={itens.length === 0 ? "Nenhum item para exportar com esses filtros" : "Baixar CSV com os filtros da tela"}
      onClick={() => baixarArquivo(csvEstoque(itens, comValores), nomeArquivoCsvEstoque(hojeLocal()))}
    >
      <Icone nome="download" tamanho={18} />
      Exportar
    </button>
  );
}
