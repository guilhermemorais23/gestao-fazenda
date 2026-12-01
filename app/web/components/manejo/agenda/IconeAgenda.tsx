import type { ReactNode } from "react";
import type { IconeEvento } from "../../../lib/agenda.ts";

// Ícones de traço da Agenda do Manejo (arquivo próprio para não mexer no Icone.tsx compartilhado).
// Mesmo estilo do Icone: SVG inline, currentColor, só enfeite (aria-hidden).
export type NomeIconeAgenda = IconeEvento | "relogio" | "anterior" | "proximo" | "mais";

const DESENHOS: Record<NomeIconeAgenda, ReactNode> = {
  vacina: (
    <>
      <path d="m18 2 4 4" />
      <path d="m17 7 3-3" />
      <path d="M19 9 8.7 19.3a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 0 1 0-1.4L15 5" />
      <path d="m9 11 4 4" />
      <path d="m5 19-3 3" />
      <path d="m14 4 6 6" />
    </>
  ),
  pesagem: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M8 9a4 4 0 0 1 8 0" />
      <path d="m12 9 1.5-2" />
      <path d="M8 15h8" />
    </>
  ),
  racao: (
    <>
      <path d="M7 4h10l-1 3 2 4v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8l2-4-1-3Z" />
      <path d="M8 7h8" />
      <path d="M10 14c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2" />
    </>
  ),
  reproducao: (
    <>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
      <path d="M12 10v5M9.5 12.5h5" />
    </>
  ),
  ferramenta: (
    <>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5Z" />
    </>
  ),
  movimento: (
    <>
      <path d="M4 8h13" />
      <path d="m14 5 3 3-3 3" />
      <path d="M20 16H7" />
      <path d="m10 13-3 3 3 3" />
    </>
  ),
  limpeza: (
    <>
      <path d="m14 4-5 9" />
      <path d="M6 13h8l1 7H5l1-7Z" />
      <path d="M8.5 20v-3M11.5 20v-3" />
    </>
  ),
  tarefa: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 3h6v3H9z" />
      <path d="m9 13 2 2 4-4" />
    </>
  ),
  relogio: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  anterior: <path d="m15 6-6 6 6 6" />,
  proximo: <path d="m9 6 6 6-6 6" />,
  mais: <path d="M12 5v14M5 12h14" />,
};

export default function IconeAgenda({ nome, tamanho = 20, className }: { nome: NomeIconeAgenda; tamanho?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={tamanho}
      height={tamanho}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {DESENHOS[nome]}
    </svg>
  );
}
