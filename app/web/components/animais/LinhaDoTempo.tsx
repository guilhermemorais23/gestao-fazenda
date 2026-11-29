import { ROTULO_EVENTO, rotuloDe } from "../../lib/animais.ts";
import { data } from "../../lib/formato.ts";
import type { FichaAnimal } from "../../lib/tipos.ts";

type Evento = FichaAnimal["linhaDoTempo"][number];

/** Eventos do animal, do mais novo para o mais antigo (a API já manda nessa ordem). */
export default function LinhaDoTempo({ eventos }: { eventos: Evento[] }) {
  if (eventos.length === 0) return <p className="lista-vazia">Nenhum evento registrado.</p>;
  return (
    <ol className="linha-do-tempo">
      {eventos.map((e, i) => (
        <li key={`${e.data}-${e.tipo}-${i}`} className={`evento evento-${e.tipo}`}>
          <time dateTime={e.data} className="evento-data">
            {data(e.data)}
          </time>
          <div>
            <p className="evento-tipo">{rotuloDe(ROTULO_EVENTO, e.tipo, e.tipo)}</p>
            <p>{e.texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
