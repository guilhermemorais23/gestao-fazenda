"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { contagemAnimais, gmdTexto, hrefAba, rotuloCategoria, ROTULO_SEXO } from "../../lib/animais.ts";
import { data, kg } from "../../lib/formato.ts";
import { alternar, hrefTransferir } from "../../lib/transferencia.ts";
import type { AnimalDoLote } from "../../lib/tipos.ts";

type Props = { loteId: number; animais: AnimalDoLote[]; podeTransferir: boolean };

// D1: transferência em grupo. Marca os animais e abre a tela de destino com os códigos
// (e o lote de onde veio, para voltar). Nada é gravado aqui.
export default function SelecaoAnimais({ loteId, animais, podeTransferir }: Props) {
  const router = useRouter();
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const todos = selecionados.length === animais.length;

  if (animais.length === 0) return <p className="lista-vazia">Nenhum animal ativo neste lote.</p>;

  return (
    <div className="selecao-animais">
      {podeTransferir ? (
        <div className="selecao-barra">
          <button
            type="button"
            className="botao botao-secundario"
            onClick={() => setSelecionados(todos ? [] : animais.map((a) => a.codigo))}
          >
            {todos ? "Desmarcar todos" : "Marcar todos"}
          </button>
          <p className="selecao-contagem" aria-live="polite">
            {selecionados.length === 0 ? "Nenhum animal marcado" : `${contagemAnimais(selecionados.length)} ${selecionados.length === 1 ? "marcado" : "marcados"}`}
          </p>
          <button
            type="button"
            className="botao botao-principal"
            disabled={selecionados.length === 0}
            onClick={() => router.push(hrefTransferir(selecionados, { lote: loteId }))}
          >
            Transferir selecionados
          </button>
        </div>
      ) : null}

      <ul className="lista-selecao">
        {animais.map((a) => {
          const marcado = selecionados.includes(a.codigo);
          const id = `sel-${a.codigo}`;
          return (
            <li key={a.codigo} className="item-selecao" data-marcado={marcado || undefined}>
              {podeTransferir ? (
                <input id={id} type="checkbox" checked={marcado} onChange={() => setSelecionados((s) => alternar(s, a.codigo))} />
              ) : null}
              <label htmlFor={podeTransferir ? id : undefined} className="item-selecao-texto">
                <span className="codigo-animal">{a.codigo}</span>
                {a.nome ? <span className="cartao-nome"> {a.nome}</span> : null}
                <span className="cartao-meta bloco-linha">
                  {rotuloCategoria(a.categoria)} · {ROTULO_SEXO[a.sexo]}
                  {a.localNome ? ` · ${a.localNome}` : ""}
                  {a.pesoAtualKg !== null ? ` · ${kg(a.pesoAtualKg)}` : " · sem pesagem"}
                  {a.dataUltimaPesagem ? ` em ${data(a.dataUltimaPesagem)}` : ""}
                  {a.gmdUltimo !== null && a.gmdUltimo !== undefined ? ` · GMD ${gmdTexto(a.gmdUltimo)}` : ""}
                </span>
              </label>
              <Link href={hrefAba(a.codigo, "resumo", loteId)} className="botao botao-secundario botao-pequeno" aria-label={`Ver ficha de ${a.codigo}`}>
                Ficha
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
