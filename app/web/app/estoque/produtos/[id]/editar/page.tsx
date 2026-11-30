import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { buscarOpcoesEstoque, buscarProduto, exigirAdministrador } from "../../../../../lib/api.ts";
import { hrefProduto } from "../../../../../lib/estoque.ts";
import { idValido } from "../../../../../lib/lotes.ts";
import FormProduto from "../../../../../components/estoque/FormProduto";

type Props = { params: Promise<{ id: string }> };

// Título e página pedem o mesmo produto: o fetch tem signal (sem memoização do Next), então cache().
const produtoDoId = cache(buscarProduto);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await produtoDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `Editar ${r.dados.produto.nome} — Estoque — Fazenda Horizonte` : "Editar produto — Fazenda Horizonte" };
}

export default async function EditarProduto({ params }: Props) {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, opcoes] = await Promise.all([produtoDoId(id), buscarOpcoesEstoque()]);
  if (r && "naoEncontrado" in r) notFound();
  const d = r?.dados;

  return (
    <div className="pagina pagina-form">
      <p>
        <Link href={hrefProduto(id)} className="link-acao">
          ← Voltar para o produto
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Editar produto{d ? <span className="ficha-nome"> · {d.produto.nome}</span> : null}</h1>
        <p className="texto-suave">O produto nunca é apagado: com saldo zero, pode ser inativado. A unidade não muda depois da primeira movimentação.</p>
      </header>
      {d && opcoes ? (
        <FormProduto modo="editar" opcoes={opcoes} produto={d.produto} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
