import Link from "next/link";
import { DIAS_SEMANA, gradeDoMes, hrefDia, hrefMes, mesVizinho, rotuloMes } from "../../../lib/agenda.ts";
import IconeAgenda from "./IconeAgenda";

const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const NOMES_MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function rotuloDia(iso: string, semana: number, eventos: number, hoje: boolean): string {
  const [, m, d] = iso.split("-").map(Number);
  const qtd = eventos === 0 ? "sem atividades" : eventos === 1 ? "1 atividade" : `${eventos} atividades`;
  return `${NOMES_DIAS[semana]}, ${d} de ${NOMES_MESES[m - 1]}${hoje ? " (hoje)" : ""}: ${qtd}`;
}

type Props = { mes: string; dia: string; hoje: string; eventosPorDia: Map<string, number> };

// Calendário do mês (servidor): cada dia é um link (?mes=&dia=) e as setas trocam de mês.
// Dia escolhido no círculo verde; dia com evento com um pontinho; hoje com contorno.
export default function CalendarioMes({ mes, dia, hoje, eventosPorDia }: Props) {
  const semanas = gradeDoMes(mes);
  const anterior = mesVizinho(mes, -1);
  const proximo = mesVizinho(mes, 1);
  return (
    <section className="vg-painel agenda-calendario" aria-labelledby="titulo-calendario">
      <header className="agenda-mes">
        <Link href={hrefMes(anterior)} className="agenda-mes-seta" aria-label={`Mês anterior: ${rotuloMes(anterior)}`} scroll={false}>
          <IconeAgenda nome="anterior" tamanho={18} />
        </Link>
        <h2 id="titulo-calendario" aria-live="polite">
          {rotuloMes(mes)}
        </h2>
        <Link href={hrefMes(proximo)} className="agenda-mes-seta" aria-label={`Próximo mês: ${rotuloMes(proximo)}`} scroll={false}>
          <IconeAgenda nome="proximo" tamanho={18} />
        </Link>
      </header>
      <table className="agenda-grade">
        <thead>
          <tr>
            {DIAS_SEMANA.map((d, i) => (
              <th key={d} scope="col" abbr={NOMES_DIAS[i]}>
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanas.map((semana) => (
            <tr key={semana[0].data}>
              {semana.map((c, i) => {
                const n = eventosPorDia.get(c.data) ?? 0;
                const escolhido = c.data === dia;
                return (
                  <td key={c.data}>
                    <Link
                      href={hrefDia(c.data)}
                      scroll={false}
                      className="agenda-dia"
                      data-fora={c.doMes ? undefined : true}
                      data-hoje={c.data === hoje || undefined}
                      data-evento={n > 0 || undefined}
                      aria-current={escolhido ? "date" : undefined}
                      aria-label={rotuloDia(c.data, i, n, c.data === hoje)}
                    >
                      {c.dia}
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="agenda-legenda">
        <span className="agenda-legenda-ponto" aria-hidden="true" /> dia com atividade
        {hoje.slice(0, 7) !== mes ? (
          <>
            {" · "}
            <Link href={hrefDia(hoje)} scroll={false} className="agenda-legenda-hoje">
              Voltar para hoje
            </Link>
          </>
        ) : null}
      </p>
    </section>
  );
}
