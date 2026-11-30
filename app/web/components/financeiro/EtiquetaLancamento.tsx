import { rotuloStatus } from "../../lib/financeiro.ts";
import type { Lancamento } from "../../lib/tipos.ts";

// Status do lançamento em texto (nunca só cor): pago/recebido, pendente, previsto ou cancelado.
export default function EtiquetaLancamento({ l }: { l: Pick<Lancamento, "status" | "tipo"> }) {
  return <span className={`etiqueta etiqueta-lanc-${l.status}`}>{rotuloStatus(l)}</span>;
}
