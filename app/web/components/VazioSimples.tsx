import { buscarInicio } from "../lib/api.ts";
import { mostrarVazioSimples } from "../lib/boasVindas.ts";
import type { TelaSimples } from "../lib/boasVindas.ts";
import { ROTULO_VER_DEMO } from "../lib/modo.ts";
import BotaoModo from "./shell/BotaoModo";

/**
 * Vazio simples (Parte 11, D13) das telas sem boas-vindas completas: só na fazenda do cliente e
 * quando a contagem da tela é zero. Fica acima do que a tela já mostra.
 */
export default async function VazioSimples({ tela }: { tela: TelaSimples }) {
  if (!mostrarVazioSimples(tela, await buscarInicio())) return null;
  return (
    <div className="vazio-simples" role="status">
      <p>Ainda não há registros aqui.</p>
      <BotaoModo para="demo" className="botao botao-secundario botao-pequeno">
        {ROTULO_VER_DEMO}
      </BotaoModo>
    </div>
  );
}
