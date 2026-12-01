import type { ReactNode } from "react";
import type { IconeFinanceiro as Nome } from "../../lib/financeiroPainel.ts";

// Ícones de traço do Financeiro (mesmo jeito de components/Icone.tsx, num arquivo próprio para não
// mexer no compartilhado). Só enfeite: o texto ao lado diz o que é.
const DESENHOS: Record<Nome, ReactNode> = {
  // Cofrinho com moeda entrando.
  receita: (
    <>
      <path d="M5 11.5C5 8.5 8 6.5 12 6.5s7 2 7 5c0 1.6-.8 3-2 3.9V18h-2.5v-1.6a9 9 0 0 1-5 0V18H7v-2.6c-1.2-.9-2-2.3-2-3.9Z" />
      <path d="M19 10.5h1.5" />
      <circle cx="15.5" cy="10.5" r=".6" />
      <path d="M10.5 3.5h3" />
    </>
  ),
  // Seta para baixo saindo da carteira.
  despesa: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M16 13h2" />
      <path d="M12 2.5v6M9.5 6 12 8.5 14.5 6" />
    </>
  ),
  // Tendência subindo.
  resultado: (
    <>
      <path d="M4 19h16" />
      <path d="m5 15 4.5-4.5 3 3L19 7" />
      <path d="M14.5 7H19v4.5" />
    </>
  ),
  // Boleto com prazo.
  "a-pagar": (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 9.5h16M8.5 3v4M15.5 3v4" />
      <path d="M8 13.5h3M8 16.5h6" />
    </>
  ),
  // Mão recebendo moeda.
  "a-receber": (
    <>
      <circle cx="15" cy="7" r="3" />
      <path d="M3 15.5h3l3.5-1.5h3a1.5 1.5 0 0 1 0 3H10" />
      <path d="m12.5 17 5-2.2a1.5 1.5 0 0 1 1.3 2.7L13 20.5H6l-3-1" />
    </>
  ),
  // Documento de conta.
  conta: (
    <>
      <path d="M7 3h7l4 4v14H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6M9 15.5h6M9 8.5h2" />
    </>
  ),
};

export default function IconeFinanceiro({ nome, tamanho = 22 }: { nome: Nome; tamanho?: number }) {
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
