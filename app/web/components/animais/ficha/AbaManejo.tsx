import Link from "next/link";
import { data } from "../../../lib/formato.ts";
import { hrefManejo, hrefNovoManejo } from "../../../lib/manejo.ts";
import type { FichaAnimal } from "../../../lib/tipos.ts";
import { Painel, Vazio } from "./Comum";

// Manejo: sanidade (do animal e dos lotes em que ele estava no dia) e reprodução.
export default function AbaManejo({ f }: { f: FichaAnimal }) {
  const a = f.animal;
  const ativo = a.status === "ativo";
  const mostraReproducao = a.sexo === "F" || f.reproducao.length > 0;
  return (
    <div className="fa-coluna">
      <Painel
        titulo="Sanidade"
        id="t-sanidade"
        icone="seringa"
        extra={
          ativo ? (
            <Link href={hrefNovoManejo({ animal: a.codigo })} className="botao botao-principal">
              Registrar manejo
            </Link>
          ) : null
        }
      >
        {f.manejo.length === 0 ? (
          <Vazio>Nenhum manejo registrado para este animal nem para os lotes em que ele esteve.</Vazio>
        ) : (
          <ol className="fa-eventos">
            {f.manejo.map((m) => (
              <li key={m.id} data-cancelado={m.anulado || undefined}>
                <time dateTime={m.data} className="fa-evento-data">
                  {data(m.data)}
                </time>
                <div>
                  <p>
                    <Link href={hrefManejo(m.id)}>
                      <strong>{m.tipoRotulo}</strong>
                      {m.produto ? `: ${m.produto}` : ""}
                    </Link>
                    {m.anulado ? <span className="etiqueta etiqueta-lanc-cancelado">Anulado</span> : null}
                  </p>
                  <p className="fa-evento-meta">
                    {m.animalCodigo ? "Neste animal" : `No lote ${m.loteNome}`}
                    {m.dose !== null ? ` · dose ${String(m.dose).replace(".", ",")} ${m.unidadeDose ?? ""}`.trimEnd() : ""}
                    {m.veterinario ? ` · ${m.veterinario}` : m.responsavel ? ` · ${m.responsavel}` : ""}
                    {m.proximaData ? ` · próximo em ${data(m.proximaData)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="fa-nota">Manejo anulado continua no histórico, mas sai do custo.</p>
      </Painel>

      {mostraReproducao ? (
        <Painel
          titulo="Reprodução"
          id="t-repro"
          icone="coracao"
          extra={
            a.sexo === "F" && ativo ? (
              <Link href={`/manejo/reproducao/novo?animal=${encodeURIComponent(a.codigo)}`} className="botao botao-secundario">
                Registrar evento reprodutivo
              </Link>
            ) : null
          }
        >
          {f.reproducao.length === 0 ? (
            <Vazio>Nenhum evento reprodutivo registrado.</Vazio>
          ) : (
            <ol className="fa-eventos">
              {f.reproducao.map((e) => (
                <li key={e.id}>
                  <time dateTime={e.data} className="fa-evento-data">
                    {data(e.data)}
                  </time>
                  <div>
                    <p>
                      <strong>{e.tipoRotulo}</strong>
                      {e.femeaCodigo !== a.codigo ? ` · fêmea ${e.femeaCodigo}` : ""}
                      {e.machoCodigo && e.machoCodigo !== a.codigo ? ` · reprodutor ${e.machoCodigo}` : ""}
                    </p>
                    <p className="fa-evento-meta">
                      {[e.resultadoRotulo, e.previsaoParto ? `parto previsto ${data(e.previsaoParto)}` : null, e.filhoteCodigo ? `filhote ${e.filhoteCodigo}` : null, e.observacao]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Painel>
      ) : null}
    </div>
  );
}
