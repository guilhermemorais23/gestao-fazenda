import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { buscarFicha, buscarOpcoesPesagens, buscarTodosAnimais } from "../../../lib/api.ts";
import { ROTULO_ESPECIE, hrefAba, rotuloCategoria } from "../../../lib/animais.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { lerAnimalDaUrl, pesagensValidas } from "../../../lib/pesagens.ts";
import type { AnimalDaLista, Especie } from "../../../lib/tipos.ts";
import FormPesagem from "../../../components/pesagens/FormPesagem";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Registrar pesagem — Fazenda Horizonte" };

const ERRO_API = "Não foi possível carregar os dados da demo. A API está ligada?";

// /pesagens/registrar?animal=BOI-001. Vem da ficha (botão "Registrar pesagem") ou da página
// Pesagens. Sem ?animal=, mostra a escolha do animal (formulário GET, funciona sem JavaScript).
// O formulário envia JSON para /api/pesagens; D2 (discrepância) é tratado no FormPesagem.
export default async function RegistrarPesagem({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const busca = await searchParams;
  const codigo = lerAnimalDaUrl(busca.animal);
  const pedido = typeof busca.animal === "string" && busca.animal.trim() !== "";

  if (codigo === null) {
    const todos = await buscarTodosAnimais();
    return (
      <Pagina voltar={{ href: "/pesagens", rotulo: "Voltar para Pesagens" }} titulo="Registrar pesagem">
        {pedido ? (
          <p className="aviso aviso-suave" role="status">
            Código de animal inválido. Escolha o animal na lista.
          </p>
        ) : null}
        {todos ? (
          <EscolherAnimal animais={todos.itens.filter((a) => a.status === "ativo")} />
        ) : (
          <p className="aviso aviso-erro" role="alert">
            {ERRO_API}
          </p>
        )}
      </Pagina>
    );
  }

  const [ficha, opcoes] = await Promise.all([buscarFicha(codigo), buscarOpcoesPesagens()]);
  const voltarFicha = { href: hrefAba(codigo, "pesagens"), rotulo: "Voltar para a ficha" };

  if (ficha && "naoEncontrado" in ficha) {
    return (
      <Pagina voltar={{ href: "/pesagens/registrar", rotulo: "Escolher outro animal" }} titulo="Registrar pesagem">
        <p className="aviso aviso-erro" role="alert">
          Animal {codigo} não encontrado.
        </p>
      </Pagina>
    );
  }
  if (ficha === null || opcoes === null) {
    return (
      <Pagina voltar={voltarFicha} titulo={`Registrar pesagem de ${codigo}`}>
        <p className="aviso aviso-erro" role="alert">
          {ERRO_API}
        </p>
      </Pagina>
    );
  }

  const f = ficha.dados;
  const a = f.animal;
  if (a.status !== "ativo") {
    return (
      <Pagina voltar={voltarFicha} titulo={`Registrar pesagem de ${codigo}`}>
        <p className="aviso aviso-suave" role="status">
          {codigo} não está no rebanho ativo: não recebe pesagem nova.
        </p>
      </Pagina>
    );
  }

  const ultima = pesagensValidas(f.pesagens).at(-1) ?? null;
  return (
    <Pagina voltar={voltarFicha} titulo={`Registrar pesagem de ${codigo}`}>
      <p className="texto-suave">
        {a.nome ? `${a.nome} · ` : ""}
        {ROTULO_ESPECIE[a.especie]} · {rotuloCategoria(a.categoria)}
        {a.loteNome ? ` · ${a.loteNome}` : " · sem lote"}
      </p>
      <FormPesagem
        modo="individual"
        animais={[{ codigo: a.codigo, nome: a.nome, categoria: a.categoria, pesoAtualKg: f.pesoAtualKg, dataUltimaPesagem: ultima?.data ?? null }]}
        tipos={opcoes.tipos}
        tipoPadrao={opcoes.tipoPadrao}
        hoje={opcoes.hoje}
        pesoMaxKg={opcoes.limites.pesoMaxKgPorEspecie[a.especie] ?? null}
        voltar={voltarFicha}
      />
    </Pagina>
  );
}

function Pagina({ voltar, titulo, children }: { voltar: { href: string; rotulo: string }; titulo: string; children: ReactNode }) {
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm trilha={[{ rotulo: "Pesagens", href: "/pesagens" }, { rotulo: "Registrar pesagem" }]} voltar={voltar} titulo={titulo} />
      {children}
    </div>
  );
}

const ORDEM_ESPECIES: Especie[] = ["bovino", "ovino", "equino"];

/** Escolha do animal: um select nativo (bom no celular), agrupado por espécie. GET -> ?animal=. */
function EscolherAnimal({ animais }: { animais: AnimalDaLista[] }) {
  if (animais.length === 0) return <p className="lista-vazia">Nenhum animal ativo para pesar.</p>;
  return (
    <form method="get" action="/pesagens/registrar" className="form-animal">
      <fieldset className="grupo-form">
        <legend>Animal</legend>
        <div className="campo">
          <label htmlFor="campo-animal">Qual animal foi pesado?</label>
          <select id="campo-animal" name="animal" required defaultValue="">
            <option value="" disabled>
              Escolha
            </option>
            {ORDEM_ESPECIES.map((e) => {
              const daEspecie = animais.filter((a) => a.especie === e);
              return daEspecie.length ? (
                <optgroup key={e} label={ROTULO_ESPECIE[e]}>
                  {daEspecie.map((a) => (
                    <option key={a.codigo} value={a.codigo}>
                      {a.codigo}
                      {a.nome ? ` · ${a.nome}` : ""}
                      {a.loteNome ? ` · ${a.loteNome}` : ""}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
          <p className="campo-dica">Para pesar um lote inteiro, use “Pesar lote” na página Pesagens ou no detalhe do lote.</p>
        </div>
      </fieldset>
      <div className="acoes-form">
        <button type="submit" className="botao botao-principal">
          Continuar
        </button>
        <Link href="/pesagens" className="botao botao-secundario">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
