import type { ProdutoDoEstoque } from "../../lib/tipos.ts";

// Situação do produto: inativo, abaixo do mínimo (alerta automático) ou no nível. O texto sempre diz qual é.
export function EtiquetaEstoque({ p }: { p: Pick<ProdutoDoEstoque, "status" | "abaixoMinimo"> }) {
  if (p.status === "inativo") return <span className="etiqueta etiqueta-status etiqueta-status-morto">Inativo</span>;
  if (p.abaixoMinimo) {
    return (
      <span className="etiqueta etiqueta-alerta">
        <span aria-hidden="true">! </span>Abaixo do mínimo
      </span>
    );
  }
  return <span className="etiqueta etiqueta-status etiqueta-status-ativo">No nível</span>;
}
