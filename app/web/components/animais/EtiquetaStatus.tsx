import { ROTULO_STATUS } from "../../lib/animais.ts";
import { tomStatus } from "../../lib/listaAnimais.ts";
import type { StatusAnimal } from "../../lib/tipos.ts";

/** Etiqueta do status: ativo verde, vendido cinza, morto cinza-escuro, baixado âmbar. O texto diz qual é. */
export default function EtiquetaStatus({ status }: { status: StatusAnimal }) {
  return <span className={`etiqueta etiqueta-status etiqueta-status-${status} status-${tomStatus(status)}`}>{ROTULO_STATUS[status]}</span>;
}
