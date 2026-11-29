import { rotuloStatusLote } from "../../lib/lotes.ts";
import { rotuloStatusLocal } from "../../lib/locais.ts";

// "Ativo" com a cor do normal; encerrado/inativo neutro. O texto sempre diz qual é.
export function EtiquetaLote({ status }: { status: string }) {
  const classe = status === "ativo" ? "etiqueta-status-ativo" : "etiqueta-status-morto";
  return <span className={`etiqueta etiqueta-status ${classe}`}>{rotuloStatusLote(status)}</span>;
}

export function EtiquetaLocal({ status }: { status: string }) {
  const classe = status === "ativo" ? "etiqueta-status-ativo" : "etiqueta-status-morto";
  return <span className={`etiqueta etiqueta-status ${classe}`}>{rotuloStatusLocal(status)}</span>;
}

/** D3: a capacidade só avisa. */
export function EtiquetaCapacidade() {
  return <span className="etiqueta etiqueta-alerta">Acima da capacidade</span>;
}
