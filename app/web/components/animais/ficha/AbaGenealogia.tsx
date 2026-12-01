import Link from "next/link";
import { ROTULO_SEXO, hrefAba } from "../../../lib/animais.ts";
import { data } from "../../../lib/formato.ts";
import type { FichaAnimal, Parente } from "../../../lib/tipos.ts";
import AvatarAnimal from "../AvatarAnimal";
import { Painel, Vazio, hrefFicha } from "./Comum";

function CartaoParente({ papel, p, especie }: { papel: string; p: Parente | null; especie: FichaAnimal["animal"]["especie"] }) {
  return (
    <div className="fa-parente">
      <span className="fa-parente-papel">{papel}</span>
      {p ? (
        <Link href={hrefFicha(p.codigo)} className="fa-parente-link">
          <AvatarAnimal especie={especie} raca={null} codigo={p.codigo} tamanho={36} />
          <span>
            <strong>{p.codigo}</strong>
            {p.nome ? <span className="texto-suave"> · {p.nome}</span> : null}
          </span>
        </Link>
      ) : (
        <span className="fa-parente-vazio">Não informado</span>
      )}
    </div>
  );
}

// Genealogia: pai e mãe do cadastro (só o que está no banco, nada inventado) e as crias.
export default function AbaGenealogia({ f, admin }: { f: FichaAnimal; admin: boolean }) {
  const a = f.animal;
  const faltam = !a.pai || !a.mae;
  return (
    <div className="fa-coluna">
      <Painel titulo="Pais" id="t-pais" icone="raca">
        <div className="fa-pais">
          <CartaoParente papel="Pai" p={a.pai} especie={a.especie} />
          <CartaoParente papel="Mãe" p={a.mae} especie={a.especie} />
        </div>
        {faltam ? (
          <p className="fa-nota">
            &quot;Não informado&quot;: o cadastro deste animal não registra {!a.pai && !a.mae ? "pai nem mãe" : !a.pai ? "o pai" : "a mãe"} (comum em animal comprado
            ou que já estava na fazenda).{" "}
            {admin ? "Dá para informar em Editar, escolhendo um animal já cadastrado." : "O administrador pode informar no cadastro."}
          </p>
        ) : null}
      </Painel>

      <Painel titulo="Crias cadastradas" id="t-crias" icone="animal">
        {a.filhos.length === 0 ? (
          <Vazio>Nenhuma cria cadastrada com este animal como {a.sexo === "F" ? "mãe" : "pai"}.</Vazio>
        ) : (
          <ul className="fa-crias">
            {a.filhos.map((x) => (
              <li key={x.codigo}>
                <Link href={hrefFicha(x.codigo)}>
                  <strong>{x.codigo}</strong>
                  {x.nome ? ` — ${x.nome}` : ""}
                </Link>
                <span className="texto-suave">
                  {ROTULO_SEXO[x.sexo]}
                  {x.nascimento ? ` · nascido em ${data(x.nascimento)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        {f.reproducao.length > 0 ? (
          <p className="fa-nota">
            Coberturas, diagnósticos e partos ficam na aba{" "}
            <Link href={hrefAba(a.codigo, "manejo")} scroll={false}>
              Manejo
            </Link>
            .
          </p>
        ) : null}
      </Painel>
    </div>
  );
}
