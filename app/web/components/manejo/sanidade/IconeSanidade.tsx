import type { ReactNode } from "react";
import type { IconeTipoSanidade } from "../../../lib/listaSanidade.ts";

// Ícones de traço de cada tipo de manejo sanitário (arquivo próprio para não mexer no Icone.tsx
// compartilhado). Mesmo estilo do Icone: SVG inline, currentColor, só enfeite (aria-hidden).
const DESENHOS: Record<IconeTipoSanidade, ReactNode> = {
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
  vermifugo: (
    <>
      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
      <path d="m8.5 8.5 7 7" />
    </>
  ),
  remedio: (
    <>
      <rect x="6" y="7" width="12" height="14" rx="2" />
      <path d="M8 3h8v4H8z" />
      <path d="M12 11v6M9 14h6" />
    </>
  ),
  exame: (
    <>
      <path d="M9 3h6" />
      <path d="M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3" />
      <path d="M7.5 15h9" />
    </>
  ),
  ocorrencia: (
    <>
      <path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  consulta: (
    <>
      <path d="M5 3v5a5 5 0 0 0 10 0V3" />
      <path d="M10 13v2a5 5 0 0 0 10 0v-2" />
      <circle cx="20" cy="11" r="2" />
    </>
  ),
  procedimento: (
    <>
      <rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)" />
      <path d="M10 10h.01M14 14h.01M12 12h.01" />
    </>
  ),
  prancheta: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 2h6v4H9z" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
};

export default function IconeSanidade({ nome, tamanho = 20 }: { nome: IconeTipoSanidade; tamanho?: number }) {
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
      className="icone"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
