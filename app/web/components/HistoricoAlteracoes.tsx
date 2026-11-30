import { dataHora } from "../lib/animais.ts";
import type { RegistroAuditoria } from "../lib/tipos.ts";

type Props = {
  registros: RegistroAuditoria[];
  /** Valor do antes/depois em texto (rótulo, data, nome do local...). */
  formatar: (campo: string, valor: unknown) => string;
  vazio: string;
};

// Histórico de alterações (auditoria), do mais novo para o mais antigo. Valores sempre como texto.
export default function HistoricoAlteracoes({ registros, formatar, vazio }: Props) {
  if (registros.length === 0) return <p className="lista-vazia">{vazio}</p>;
  return (
    <ol className="lista historico">
      {registros.map((r, i) => (
        <li key={`${r.dataHora}-${i}`}>
          <p className="item-linha">
            <strong>{r.acao === "criado" ? "Cadastro criado" : "Cadastro alterado"}</strong>
            <span className="item-meta">
              {dataHora(r.dataHora)} · {r.usuario}
            </span>
          </p>
          <ul className="mudancas">
            {r.mudancas.map((m) => (
              <li key={m.campo}>
                <span className="mudanca-campo">{m.rotulo}:</span>{" "}
                {r.acao === "criado" ? (
                  formatar(m.campo, m.depois)
                ) : (
                  <>
                    <span className="mudanca-antes">{formatar(m.campo, m.antes)}</span>
                    <span aria-hidden="true"> → </span>
                    <span className="sr-only"> passou para </span>
                    <span className="mudanca-depois">{formatar(m.campo, m.depois)}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
