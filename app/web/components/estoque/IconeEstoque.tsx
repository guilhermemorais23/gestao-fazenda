import type { ReactNode } from "react";

// Ícones só do Estoque, no mesmo traço do components/Icone.tsx (SVG inline, currentColor,
// aria-hidden). Ficam aqui para não mexer no arquivo de ícones comum.
export type NomeIconeEstoque = "caixa" | "saco" | "frasco" | "seta-baixo" | "entrada" | "saida" | "moedas";

const DESENHOS: Record<NomeIconeEstoque, ReactNode> = {
  caixa: (
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <path d="m4 7.5 8 4.5 8-4.5" />
      <path d="M12 12v9" />
    </>
  ),
  saco: (
    <>
      <path d="M8 4h8l-1.5 3h-5z" />
      <path d="M9.5 7C6.5 9 5 12.5 5 16c0 2.2 1.8 4 4 4h6c2.2 0 4-1.8 4-4 0-3.5-1.5-7-4.5-9" />
      <path d="M9 14h6" />
    </>
  ),
  frasco: (
    <>
      <path d="M9 3h6" />
      <path d="M10 3v4l-4 5v7a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-7l-4-5V3" />
      <path d="M6 14h12" />
    </>
  ),
  "seta-baixo": (
    <>
      <path d="M12 4v15" />
      <path d="m6 13 6 6 6-6" />
    </>
  ),
  entrada: (
    <>
      <path d="M12 3v11" />
      <path d="m8 10 4 4 4-4" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  saida: (
    <>
      <path d="M12 14V3" />
      <path d="m8 7 4-4 4 4" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  moedas: (
    <>
      <ellipse cx="9" cy="6" rx="5" ry="2.2" />
      <path d="M4 6v4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2V6" />
      <path d="M4 10v4c0 1.2 2.2 2.2 5 2.2" />
      <ellipse cx="15" cy="14" rx="5" ry="2.2" />
      <path d="M10 14v4c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-4" />
    </>
  ),
};

export default function IconeEstoque({ nome, tamanho = 20 }: { nome: NomeIconeEstoque; tamanho?: number }) {
  return (
    <svg
      className="icone"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
