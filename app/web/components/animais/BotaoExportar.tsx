"use client";

import { useState } from "react";
import Icone from "../Icone";
import { queryDosFiltros } from "../../lib/animais.ts";
import type { FiltrosAnimais } from "../../lib/animais.ts";
import { hojeLocal } from "../../lib/formato.ts";
import { csvAnimais, nomeArquivoCsv } from "../../lib/listaAnimais.ts";
import type { ListaAnimais } from "../../lib/tipos.ts";
import { baixarArquivo } from "./baixarArquivo.ts";

// "Exportar": o CSV dos animais com os filtros da tela (todas as páginas). O relatório de
// inventário não filtra, então a lista vem de /api/animais com os mesmos filtros e o CSV é
// montado aqui (UTF-8 com BOM, ";", sem R$).
export default function BotaoExportar({ filtros, desligado }: { filtros: FiltrosAnimais; desligado: boolean }) {
  const [estado, setEstado] = useState<"pronto" | "gerando" | "erro">("pronto");

  async function exportar() {
    setEstado("gerando");
    try {
      const r = await fetch(`/api/animais${queryDosFiltros(filtros)}`, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(String(r.status));
      const lista = (await r.json()) as ListaAnimais;
      baixarArquivo(csvAnimais(lista.itens), nomeArquivoCsv(hojeLocal()));
      setEstado("pronto");
    } catch {
      setEstado("erro");
    }
  }

  return (
    <>
      <button type="button" className="botao botao-secundario" disabled={desligado || estado === "gerando"} onClick={exportar}>
        <Icone nome="download" tamanho={18} />
        {estado === "gerando" ? "Gerando…" : "Exportar"}
      </button>
      {estado === "erro" ? (
        <p className="aviso aviso-erro exportar-erro" role="alert">
          Não foi possível gerar o CSV agora. Tente de novo.
        </p>
      ) : null}
    </>
  );
}
