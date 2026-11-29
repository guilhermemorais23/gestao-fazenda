import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página não encontrada — Fazenda Horizonte" };

export default function NaoEncontrada() {
  return (
    <section className="aviso-pagina">
      <h1>Página não encontrada</h1>
      <p>Este endereço não existe na demo.</p>
      <p>
        <Link href="/">Voltar ao Dashboard</Link>
      </p>
    </section>
  );
}
