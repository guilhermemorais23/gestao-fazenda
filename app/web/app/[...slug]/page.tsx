import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { encontrarPorSlug, rotasEmConstrucao } from "../../lib/menu.ts";

// Só existem as páginas do menu; qualquer outro endereço dá 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return rotasEmConstrucao().map((rota) => ({ slug: rota.slug }));
}

type Props = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = encontrarPorSlug((await params).slug);
  return { title: item ? `${item.rotulo} — Fazenda Horizonte` : "Página não encontrada" };
}

export default async function EmConstrucao({ params }: Props) {
  const item = encontrarPorSlug((await params).slug);
  if (!item) notFound();

  return (
    <section className="aviso-pagina">
      <h1>{item.rotulo}</h1>
      <p className="aviso-pagina-parte">Em construção — Parte {item.parte}</p>
      <p>{item.resumo}</p>
      <p>
        <Link href="/">Voltar ao Dashboard</Link>
      </p>
    </section>
  );
}
