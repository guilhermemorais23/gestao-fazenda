import Icone from "../Icone";
import { ROTULO_VOLTAR, TEXTO_FAIXA_DEMO } from "../../lib/modo.ts";
import BotaoModo from "./BotaoModo";

/** Faixa amarela fixa do modo demonstração (Parte 11), com a volta para a fazenda do cliente. */
export default function FaixaDemo() {
  return (
    <div className="faixa-demo" role="region" aria-label="Modo demonstração">
      <Icone nome="alerta" tamanho={20} className="faixa-demo-icone" />
      <p className="faixa-demo-texto">{TEXTO_FAIXA_DEMO}</p>
      <BotaoModo para="cliente" className="faixa-demo-botao">
        {ROTULO_VOLTAR}
      </BotaoModo>
    </div>
  );
}
