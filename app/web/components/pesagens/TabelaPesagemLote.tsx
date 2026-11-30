import { data, kg } from "../../lib/formato.ts";

type Animal = {
  codigo: string;
  nome: string | null;
  categoriaRotulo: string;
  pesoAtualKg: number | null;
  dataUltimaPesagem: string | null;
};

type Props = {
  animais: Animal[];
  pesos: Record<string, string>;
  /** Erro de cada animal (400 da API): nada foi gravado. */
  erros: Record<string, string>;
  /** Aviso de discrepância de cada animal (409, D2). */
  avisos: Record<string, string>;
  aoMudar: (codigo: string, valor: string) => void;
};

const de = (m: Record<string, string>, k: string) => (Object.hasOwn(m, k) ? m[k] : null);

// Pesagem do lote: uma linha por animal ativo, com a última pesagem ao lado e um campo de peso
// grande (teclado numérico no celular). Vazio = não pesado.
export default function TabelaPesagemLote({ animais, pesos, erros, avisos, aoMudar }: Props) {
  return (
    <ul className="lista-selecao">
      {animais.map((a) => {
        const id = `peso-${a.codigo}`;
        const erro = de(erros, a.codigo);
        const aviso = de(avisos, a.codigo);
        return (
          <li key={a.codigo} className="item-selecao item-pesagem" data-erro={erro ? true : undefined} data-aviso={aviso ? true : undefined}>
            <div className="item-selecao-texto">
              <label htmlFor={id}>
                <span className="codigo-animal">{a.codigo}</span>
                {a.nome ? <span className="cartao-nome"> {a.nome}</span> : null}
                <span className="sr-only"> — peso em kg</span>
              </label>
              <span className="cartao-meta bloco-linha">
                {a.categoriaRotulo} · {a.pesoAtualKg !== null ? `última ${kg(a.pesoAtualKg)}` : "sem pesagem"}
                {a.dataUltimaPesagem ? ` em ${data(a.dataUltimaPesagem)}` : ""}
              </span>
              {erro ? (
                <span id={`${id}-erro`} className="campo-erro bloco-linha">
                  {erro}
                </span>
              ) : null}
              {aviso ? (
                <span id={`${id}-aviso`} className="campo-aviso bloco-linha">
                  {aviso}
                </span>
              ) : null}
            </div>
            <input
              id={id}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="next"
              maxLength={12}
              className="campo-peso"
              placeholder="kg"
              value={de(pesos, a.codigo) ?? ""}
              onChange={(e) => aoMudar(a.codigo, e.target.value)}
              aria-invalid={erro ? true : undefined}
              aria-describedby={[erro ? `${id}-erro` : null, aviso ? `${id}-aviso` : null].filter(Boolean).join(" ") || undefined}
            />
          </li>
        );
      })}
    </ul>
  );
}
