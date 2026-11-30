import Link from "next/link";
import { ROTULO_ESPECIE, ROTULO_SEXO, ROTULO_STATUS, rotuloCategoria } from "../../lib/animais.ts";
import { data, kg } from "../../lib/formato.ts";
import type { AnimalDaLista } from "../../lib/tipos.ts";

type Props = { itens: AnimalDaLista[] };

const ficha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;

/** Etiqueta do status; "Ativo" fica sem cor (é o normal). */
export function EtiquetaStatus({ status }: { status: AnimalDaLista["status"] }) {
  return <span className={`etiqueta etiqueta-status etiqueta-status-${status}`}>{ROTULO_STATUS[status]}</span>;
}

function Peso({ a }: { a: AnimalDaLista }) {
  if (a.pesoAtualKg === null) return <span className="texto-suave">Sem pesagem</span>;
  return (
    <>
      <span className="valor-dado">{kg(a.pesoAtualKg)}</span>
      {a.dataUltimaPesagem ? <span className="texto-suave texto-pequeno peso-data"> em {data(a.dataUltimaPesagem)}</span> : null}
    </>
  );
}

function Acoes({ a }: { a: AnimalDaLista }) {
  const quem = a.nome ? `${a.codigo} (${a.nome})` : a.codigo;
  return (
    <div className="acoes-linha">
      <Link href={ficha(a.codigo)} className="botao botao-secundario botao-pequeno" aria-label={`Ver ficha de ${quem}`}>
        Ver ficha
      </Link>
      <Link href={`${ficha(a.codigo)}/editar`} className="botao botao-secundario botao-pequeno so-admin" aria-label={`Editar ${quem}`}>
        Editar
      </Link>
    </div>
  );
}

// A mesma lista em dois formatos: tabela quando o conteúdo é largo (notebook e desktop) e
// cartões quando é estreito (celular e tablet). O CSS mostra só um (o outro fica display: none,
// fora também do leitor de tela). Nome e observações vêm do usuário: sempre como texto.
export default function TabelaAnimais({ itens }: Props) {
  return (
    <div className="lista-animais">
      <table className="tabela-animais">
        <caption className="sr-only">Animais encontrados</caption>
        <thead>
          <tr>
            <th scope="col">Código</th>
            <th scope="col">Nome</th>
            <th scope="col">Espécie · categoria</th>
            <th scope="col">Sexo</th>
            <th scope="col">Lote · local</th>
            <th scope="col" className="col-numero">
              Peso atual
            </th>
            <th scope="col">Entrada</th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {itens.map((a) => (
            <tr key={a.codigo}>
              <th scope="row">
                <Link href={ficha(a.codigo)} className="codigo-animal">
                  {a.codigo}
                </Link>
                {a.brinco ? <span className="texto-suave texto-pequeno bloco-linha">{a.brinco}</span> : null}
              </th>
              <td className="col-nome">{a.nome ?? <span className="texto-suave">—</span>}</td>
              <td>
                {ROTULO_ESPECIE[a.especie]} · {rotuloCategoria(a.categoria)}
              </td>
              <td>{ROTULO_SEXO[a.sexo]}</td>
              <td>
                {a.loteNome ?? "Sem lote"}
                {a.localNome ? <span className="texto-suave texto-pequeno bloco-linha">{a.localNome}</span> : null}
              </td>
              <td className="col-numero">
                <Peso a={a} />
              </td>
              <td className="valor-dado">{data(a.dataEntrada)}</td>
              <td>
                <EtiquetaStatus status={a.status} />
              </td>
              <td>
                <Acoes a={a} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="cartoes-animais">
        {itens.map((a) => (
          <li key={a.codigo} className="cartao-animal">
            <div className="cartao-topo">
              <Link href={ficha(a.codigo)} className="codigo-animal">
                {a.codigo}
              </Link>
              {a.nome ? <span className="cartao-nome">{a.nome}</span> : null}
              <EtiquetaStatus status={a.status} />
            </div>
            <p className="cartao-meta">
              {ROTULO_ESPECIE[a.especie]} · {rotuloCategoria(a.categoria)} · {ROTULO_SEXO[a.sexo]}
              {a.brinco ? ` · ${a.brinco}` : ""}
            </p>
            <p className="cartao-meta">
              {a.loteNome ?? "Sem lote"}
              {a.localNome ? ` · ${a.localNome}` : ""}
            </p>
            <p className="cartao-peso">
              <Peso a={a} />
            </p>
            <Acoes a={a} />
          </li>
        ))}
      </ul>
    </div>
  );
}
