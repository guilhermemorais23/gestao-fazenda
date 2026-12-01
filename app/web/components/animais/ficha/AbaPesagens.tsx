import Link from "next/link";
import { gmdTexto } from "../../../lib/animais.ts";
import { data, kg } from "../../../lib/formato.ts";
import { hrefRegistrarPesagem, pesagensValidas, rotuloTipoPesagem } from "../../../lib/pesagens.ts";
import type { FichaAnimal } from "../../../lib/tipos.ts";
import AnularPesagem from "../../pesagens/AnularPesagem";
import GraficoPesoFicha from "./GraficoPesoFicha";
import { Painel, Vazio } from "./Comum";

// Pesagens: gráfico e GMD só com as válidas; a tabela mostra todas, com a anulada marcada (D3).
export default function AbaPesagens({ f }: { f: FichaAnimal }) {
  const p = f.pesagens;
  const validas = pesagensValidas(p);
  const ativo = f.animal.status === "ativo";
  const anuladas = p.length - validas.length;
  const acao = ativo ? (
    <Link href={hrefRegistrarPesagem(f.animal.codigo)} className="botao botao-principal">
      Registrar pesagem
    </Link>
  ) : null;

  return (
    <div className="fa-coluna">
      <Painel titulo="Evolução do peso" id="t-grafico" icone="balanca" extra={acao}>
        {validas.length === 0 ? (
          <Vazio>{p.length === 0 ? "Nenhuma pesagem registrada." : "Nenhuma pesagem válida: as que existem foram anuladas."}</Vazio>
        ) : (
          <GraficoPesoFicha codigo={f.animal.codigo} pesagens={validas} />
        )}
        {validas.length === 1 ? <p className="fa-nota">GMD precisa de duas pesagens.</p> : null}
        {!ativo ? <p className="fa-nota">Animal fora do rebanho ativo: não recebe pesagem nova.</p> : null}
        <p className="fa-nota">A escala de kg não começa em 0. O ponto maior é a última pesagem válida.</p>
      </Painel>

      <Painel
        titulo="Pesagens e GMD"
        id="t-tabela"
        icone="lista"
        extra={<span className="texto-suave">{`${p.length} ${p.length === 1 ? "pesagem" : "pesagens"}${anuladas ? ` · ${anuladas} anulada${anuladas === 1 ? "" : "s"}` : ""}`}</span>}
      >
        {p.length === 0 ? (
          <Vazio>Nenhuma pesagem registrada.</Vazio>
        ) : (
          <div className="tabela-rolavel">
            <table className="tabela-dados tabela-pesagens fa-tabela">
              <caption className="sr-only">Pesagens de {f.animal.codigo}, da mais antiga para a mais nova</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col" className="col-num">Peso</th>
                  <th scope="col">Tipo</th>
                  <th scope="col" className="col-num">Dias</th>
                  <th scope="col" className="col-num">Ganho</th>
                  <th scope="col" className="col-num">GMD</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {p.map((x) => (
                  <tr key={x.id} data-anulada={x.anulada || undefined}>
                    <th scope="row">{data(x.data)}</th>
                    <td>{kg(x.pesoKg)}</td>
                    <td className="col-texto">{x.tipoRotulo ?? rotuloTipoPesagem(x.tipo)}</td>
                    <td>{x.diasDesdeAnterior ?? "—"}</td>
                    <td>{x.ganhoKg === null ? "—" : `${x.ganhoKg > 0 ? "+" : ""}${kg(x.ganhoKg)}`}</td>
                    <td>{gmdTexto(x.gmdDesdeAnterior)}</td>
                    <td className="col-texto col-situacao">
                      {x.anulada ? (
                        <>
                          <span className="etiqueta etiqueta-anulada">Anulada</span>
                          {x.anulacao ? (
                            <span className="motivo-anulacao">
                              Motivo: {x.anulacao.motivo}
                              {x.anulacao.usuario ? ` · por ${x.anulacao.usuario}` : ""}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          {x.discrepanciaConfirmada ? <span className="etiqueta etiqueta-neutra">Discrepância confirmada</span> : "Válida"}
                          {ativo ? <AnularPesagem id={x.id} dataPesagem={x.data} pesoKg={x.pesoKg} /> : null}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="fa-nota">
          GMD = (peso − peso anterior válido) ÷ dias entre as pesagens. Só aparece com duas pesagens e intervalo positivo. A pesagem anulada continua aqui, mas sai do
          gráfico, do GMD e do Dashboard.
        </p>
      </Painel>
    </div>
  );
}
