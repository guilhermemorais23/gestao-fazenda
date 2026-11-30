import type { ReactNode } from "react";
import type { NomeIcone } from "../lib/painel.ts";

// Ícones de traço em SVG inline (sem biblioteca): herdam a cor do texto (currentColor) e são
// só enfeite (aria-hidden). O texto ao lado (ou o aria-label do botão) é que diz o que é.
const DESENHOS: Record<NomeIcone, ReactNode> = {
  rebanho: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 19c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M15 14.2c.6-.1 1.3-.2 2-.2 2.8 0 4 1.9 4 5" />
    </>
  ),
  bovino: (
    <>
      <path d="M4 6c1 2 2.5 3 4.5 3h7c2 0 3.5-1 4.5-3" />
      <path d="M7.5 9 7 15c0 2.8 2.2 5 5 5s5-2.2 5-5l-.5-6" />
      <circle cx="10" cy="13" r=".6" />
      <circle cx="14" cy="13" r=".6" />
      <path d="M10.5 17h3" />
    </>
  ),
  ovino: (
    <>
      <path d="M8 8.5a3 3 0 0 1 5-2.2 3 3 0 0 1 5 2.7 3 3 0 0 1-1 5.5 3 3 0 0 1-5 1.5 3 3 0 0 1-5-1.5 3 3 0 0 1 1-6Z" />
      <path d="M9 16v4M15 16v4" />
      <path d="M5 9.5 3 11" />
    </>
  ),
  equino: (
    <>
      <path d="M7 21v-5l-3-3 3-7 4-2 2 2 5 1 2 4-3 1-3-2-1 5v6" />
      <circle cx="9" cy="8" r=".6" />
    </>
  ),
  peso: (
    <>
      <path d="M6 8h12l2 12H4L6 8Z" />
      <circle cx="12" cy="5" r="2" />
      <path d="M12 12v3" />
    </>
  ),
  estoque: (
    <>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </>
  ),
  dinheiro: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9.5v.01M18 14.5v.01" />
    </>
  ),
  alerta: (
    <>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 10v4.5M12 17.2v.01" />
    </>
  ),
  calendario: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  olho: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  lapis: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  mais: <path d="M12 5v14M5 12h14" />,
  download: (
    <>
      <path d="M12 4v11M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </>
  ),
  pesagem: (
    <>
      <path d="M4 18h16" />
      <path d="M5 18a7 7 0 0 1 14 0" />
      <path d="m12 18 3-4" />
    </>
  ),
  manejo: (
    <>
      <path d="m17 3 4 4M19 5l-9.5 9.5M14 6l4 4" />
      <path d="m9.5 14.5-3 3 .5 1-2.5 2.5M8 10l6 6" />
    </>
  ),
  lote: (
    <>
      <rect x="3" y="4" width="7" height="7" rx="1.5" />
      <rect x="14" y="4" width="7" height="7" rx="1.5" />
      <rect x="3" y="13" width="7" height="7" rx="1.5" />
      <rect x="14" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  consumo: (
    <>
      <path d="M4 10h16l-2 9H6l-2-9Z" />
      <path d="M8 10c0-3 1.8-5 4-5s4 2 4 5" />
    </>
  ),
  tarefa: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 12l2 2 4-4" />
    </>
  ),
  confinamento: (
    <>
      <path d="M3 9h18M3 15h18" />
      <path d="M5 6v13M12 6v13M19 6v13" />
    </>
  ),
  inicio: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="4" rx="1.5" />
      <rect x="13" y="10" width="7" height="10" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  relatorio: (
    <>
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v5h5M9 17v-3M12 17v-5M15 17v-2" />
    </>
  ),
  configuracoes: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" />
    </>
  ),
  ajuda: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.3M12 17v.01" />
    </>
  ),
  suporte: (
    <>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="6" rx="1.5" />
      <rect x="17" y="13" width="4" height="6" rx="1.5" />
      <path d="M19 19c0 1.5-1.5 2.5-4 2.5h-2" />
    </>
  ),
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  sino: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  "seta-baixo": <path d="m6 9 6 6 6-6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  seringa: (
    <>
      <path d="m18 3 3 3M19.5 4.5 16 8" />
      <path d="m14 4 6 6M17 7 8.5 15.5l-2-2L15 5" />
      <path d="M6.5 13.5 4 16l4 4 2.5-2.5M4 20l-1 1" />
    </>
  ),
  colinas: (
    <>
      <path d="M2 18.5c3.5-4.5 7-6.5 10-6.5s6.5 2 10 6.5" />
      <path d="M2 21c4-3 7.5-4.2 10.5-4.2 3.2 0 6.3 1.2 9.5 4.2" />
      <path d="M7.5 12.2a4.5 4.5 0 0 1 9 0" />
      <path d="M12 4.5v2M6.3 7.2l1.3 1.3M17.7 7.2l-1.3 1.3M3.8 11.5h1.8M18.4 11.5h1.8" />
    </>
  ),
  sair: (
    <>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M14 8l4 4-4 4M18 12H9" />
    </>
  ),
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  upload: (
    <>
      <path d="M12 16V5M7 10l5-5 5 5" />
      <path d="M4 19h16" />
    </>
  ),
  reticencias: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" />
    </>
  ),
  atualizar: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </>
  ),
  filtro: <path d="M4 5h16l-6 7v6l-4 2v-8z" />,
};

export default function Icone({ nome, tamanho = 20, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg
      className={className ? `icone ${className}` : "icone"}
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

/** Ícone de cada espécie (D3: no lugar da foto do animal). */
export const ICONE_ESPECIE = { bovino: "bovino", ovino: "ovino", equino: "equino" } as const satisfies Record<string, NomeIcone>;
