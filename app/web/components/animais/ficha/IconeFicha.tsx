import type { ReactNode } from "react";

// Ícones de traço da ficha do animal (mesmo estilo de components/Icone.tsx: 24x24, currentColor,
// só enfeite). Ficam aqui para não mexer no Icone.tsx, que outras telas usam.
export type NomeIconeFicha =
  | "balanca" | "tendencia" | "calendario" | "etiqueta" | "animal" | "raca" | "lote" | "brinco" | "idade"
  | "lapis" | "seta-baixo" | "seringa" | "coracao" | "relogio" | "alerta" | "local" | "lista" | "tarefa";

const DESENHOS: Record<NomeIconeFicha, ReactNode> = {
  balanca: (
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="3" />
      <path d="M8 9a5 5 0 0 1 8 0" />
      <path d="m12 11 1.5-2.5" />
    </>
  ),
  tendencia: (
    <>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </>
  ),
  calendario: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  etiqueta: (
    <>
      <path d="M3 12V4h8l9 9-8 8-9-9Z" />
      <circle cx="7.5" cy="8.5" r="1.2" />
    </>
  ),
  animal: (
    <>
      <path d="M4 6c1 2 2.5 3 4.5 3h7c2 0 3.5-1 4.5-3" />
      <path d="M7.5 9 7 15c0 2.8 2.2 5 5 5s5-2.2 5-5l-.5-6" />
      <path d="M10.5 17h3" />
    </>
  ),
  raca: (
    <>
      <path d="M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6" />
      <path d="M8.5 7h7M8.5 17h7" />
    </>
  ),
  lote: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  brinco: (
    <>
      <path d="M12 3 5 7v6c0 4 3 7 7 8 4-1 7-4 7-8V7l-7-4Z" />
      <circle cx="12" cy="10" r="1.6" />
    </>
  ),
  idade: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  lapis: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  "seta-baixo": <path d="m6 9 6 6 6-6" />,
  seringa: (
    <>
      <path d="m18 2 4 4M20 4l-9.5 9.5M15 5l4 4M7 13l4 4" />
      <path d="M13.5 6.5 6 14l-1 4-3 3M10 17.5l-4 1" />
    </>
  ),
  coracao: <path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10Z" />,
  relogio: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5h4" />
    </>
  ),
  alerta: (
    <>
      <path d="M12 3 2.5 20h19L12 3Z" />
      <path d="M12 10v4.5M12 17.3v.2" />
    </>
  ),
  local: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.2" />
    </>
  ),
  lista: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  tarefa: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
};

export default function IconeFicha({ nome, tamanho = 20 }: { nome: NomeIconeFicha; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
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
