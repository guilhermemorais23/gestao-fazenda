import Link from "next/link";
import Icone, { ICONE_ESPECIE } from "../Icone";
import { ROTULO_ESPECIE, ROTULO_SEXO, ROTULO_STATUS, rotuloCategoria, textoGmd } from "../../lib/animais.ts";
import { data, kg } from "../../lib/formato.ts";
import type { AnimalDaLista } from "../../lib/tipos.ts";

type Props = { itens: AnimalDaLista[] };

const ficha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;

/** Etiqueta do status; "Ativo" fica sem cor (é o normal). */
export function EtiquetaStatus({ status }: { status: AnimalDaLista["status"] }) {
  return <span className={`etiqueta etiqueta-status etiqueta-status-${status}`}>{ROTULO_STATUS[status]}</span>;
}

/** D3: no lugar da foto, o ícone da espécie num quadrado verde claro. */
function IconeEspecie({ a }: { a: AnimalDaLista }) {
  return (
    <span className="animal-icone" title={ROTULO_ESPECIE[a.especie]}>
      <Icone nome={ICONE_ESPECIE[a.especie]} tamanho={20} />
    </span>
  );
}

function Peso({ a }: { a: AnimalDaLista }) {
  if (a.pesoAtualKg === null) return <span className="texto-suave">Sem pesagem</span>;
  return <span className="valor-dado">{kg(a.pesoAtualKg)}</span>;
}

/** D6: verde com "+" quando ganha, âmbar com "−" quando perde, "—" sem dado. O sinal diz o que a cor mostra. */
function Gmd({ a }: { a: AnimalDaLista }) {
  const g = textoGmd(a.gmdKgDia);
  return (
    <span className="valor-dado gmd" data-sinal={g.sinal ?? undefined}>
      {g.texto}
    </span>
  );
}

function UltimaPesagem({ a }: { a: AnimalDaLista }) {
  if (!a.dataUltimaPesagem) return <span className="texto-suave">—</span>;
  return (
    <span className="ultima-pesagem">
      <Icone nome="calendario" tamanho={16} />
      <span className="valor-dado">{data(a.dataUltimaPesagem)}</span>
    </span>
  );
}

/** Botões-ícone na tabela; com texto nos cartões (área de toque de 44 px). */
function Acoes({ a, compacto }: { a: AnimalDaLista; compacto: boolean }) {
  const quem = a.nome ? `${a.codigo} (${a.nome})` : a.codigo;
  const classe = compacto ? "botao botao-secundario botao-icone" : "botao botao-secundario botao-pequeno";
  return (
    <div className="acoes-linha">
      <Link href={ficha(a.codigo)} className={classe} aria-label={`Ver ficha de ${quem}`} title="Ver ficha">
        <Icone nome="olho" tamanho={18} />
        {compacto ? null : <span>Ver ficha</span>}
      </Link>
      <Link href={`${ficha(a.codigo)}/editar`} className={`${classe} so-admin`} aria-label={`Editar ${quem}`} title="Editar">
        <Icone nome="lapis" tamanho={18} />
        {compacto ? null : <span>Editar</span>}
      </Link>
    </div>
  );
}

// A mesma lista em dois formatos: tabela quando o conteúdo é largo (notebook e desktop) e
// cartões quando é estreito (celular e tablet). O CSS mostra só um (o outro fica display: none,
// fora também do leitor de tela). Nome, brinco e raça vêm do usuário: sempre como texto.
export default function TabelaAnimais({ itens }: Props) {
  return (
    <div className="lista-animais animais-v2">
      <table className="tabela-animais tabela-animais-v2">
        <caption className="sr-only">Animais encontrados</caption>
        <thead>
          <tr>
            <th scope="col">Animal</th>
            <th scope="col">Espécie · raça</th>
            <th scope="col">Categoria</th>
            <th scope="col">Lote</th>
            <th scope="col" className="col-numero">
              Peso atual
            </th>
            <th scope="col" className="col-numero">
              GMD
            </th>
            <th scope="col">Status</th>
            <th scope="col">Última pesagem</th>
            <th scope="col">Ações</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((a) => (
            <tr key={a.codigo}>
              <th scope="row">
                <span className="animal-celula">
                  <IconeEspecie a={a} />
                  <span className="animal-textos">
                    <Link href={ficha(a.codigo)} className="codigo-animal">
                      {a.codigo}
                    </Link>
                    {a.brinco || a.nome ? <span className="texto-suave texto-pequeno animal-sub">{[a.brinco, a.nome].filter(Boolean).join(" · ")}</span> : null}
                  </span>
                </span>
              </th>
              <td>
                {ROTULO_ESPECIE[a.especie]}
                <span className="texto-suave texto-pequeno bloco-linha">{a.raca ?? "—"}</span>
              </td>
              <td>
                <span className="etiqueta etiqueta-categoria">{rotuloCategoria(a.categoria)}</span>
                <span className="texto-suave texto-pequeno bloco-linha">{ROTULO_SEXO[a.sexo]}</span>
              </td>
              <td>
                {a.loteNome ?? "Sem lote"}
                {a.localNome ? <span className="texto-suave texto-pequeno bloco-linha">{a.localNome}</span> : null}
              </td>
              <td className="col-numero">
                <Peso a={a} />
              </td>
              <td className="col-numero">
                <Gmd a={a} />
              </td>
              <td>
                <EtiquetaStatus status={a.status} />
              </td>
              <td>
                <UltimaPesagem a={a} />
              </td>
              <td>
                <Acoes a={a} compacto />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="cartoes-animais">
        {itens.map((a) => (
          <li key={a.codigo} className="cartao-animal">
            <div className="cartao-topo">
              <IconeEspecie a={a} />
              <span className="animal-textos">
                <Link href={ficha(a.codigo)} className="codigo-animal">
                  {a.codigo}
                </Link>
                {a.brinco || a.nome ? <span className="texto-suave texto-pequeno animal-sub">{[a.brinco, a.nome].filter(Boolean).join(" · ")}</span> : null}
              </span>
              <EtiquetaStatus status={a.status} />
            </div>
            <p className="cartao-meta">
              {ROTULO_ESPECIE[a.especie]}
              {a.raca ? ` (${a.raca})` : ""} · {rotuloCategoria(a.categoria)} · {ROTULO_SEXO[a.sexo]}
            </p>
            <p className="cartao-meta">
              {a.loteNome ?? "Sem lote"}
              {a.localNome ? ` · ${a.localNome}` : ""}
            </p>
            <dl className="cartao-numeros">
              <div>
                <dt>Peso atual</dt>
                <dd>
                  <Peso a={a} />
                </dd>
              </div>
              <div>
                <dt>GMD</dt>
                <dd>
                  <Gmd a={a} />
                </dd>
              </div>
              <div>
                <dt>Última pesagem</dt>
                <dd>
                  <UltimaPesagem a={a} />
                </dd>
              </div>
            </dl>
            <Acoes a={a} compacto={false} />
          </li>
        ))}
      </ul>
    </div>
  );
}
