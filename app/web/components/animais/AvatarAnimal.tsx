import { coresAvatar } from "../../lib/listaAnimais.ts";
import type { Especie } from "../../lib/tipos.ts";

type Props = { especie: Especie; raca: string | null; codigo: string; tamanho?: number };

// Miniatura da lista: não há foto, então um desenho simples da espécie sobre fundo suave, com
// a pelagem pela raça. É enfeite (aria-hidden): o código e a espécie estão escritos ao lado.
export default function AvatarAnimal({ especie, raca, codigo, tamanho = 40 }: Props) {
  const c = coresAvatar(especie, raca, codigo);
  return (
    <svg className="avatar-animal" width={tamanho} height={tamanho} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="10" fill={c.fundo} />
      {especie === "bovino" ? (
        <g>
          <path d="M12.5 12.5C9 12 6.5 9.5 6.5 6.5M27.5 12.5c3.5-.5 6-3 6-6" stroke="#d8c8a8" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <ellipse cx="9" cy="16.5" rx="4.2" ry="2.3" fill={c.pelagem} stroke={c.detalhe} strokeWidth=".8" transform="rotate(-18 9 16.5)" />
          <ellipse cx="31" cy="16.5" rx="4.2" ry="2.3" fill={c.pelagem} stroke={c.detalhe} strokeWidth=".8" transform="rotate(18 31 16.5)" />
          <path d="M14 11h12c2.2 0 3.6 1.9 3.3 4l-1.8 12.5c-.5 3.3-3.2 5.5-6.4 5.5h-2.2c-3.2 0-5.9-2.2-6.4-5.5L10.7 15c-.3-2.1 1.1-4 3.3-4z" fill={c.pelagem} stroke={c.detalhe} strokeWidth=".8" />
          <ellipse cx="20" cy="28.5" rx="6" ry="4.4" fill="#e7b7a5" />
          <circle cx="17.6" cy="28.6" r=".9" fill="#7a4a3c" />
          <circle cx="22.4" cy="28.6" r=".9" fill="#7a4a3c" />
          <circle cx="16.2" cy="19.5" r="1.3" fill="#1f1a17" />
          <circle cx="23.8" cy="19.5" r="1.3" fill="#1f1a17" />
        </g>
      ) : especie === "ovino" ? (
        <g>
          <ellipse cx="9.5" cy="20" rx="4" ry="2.2" fill={c.detalhe} transform="rotate(-20 9.5 20)" />
          <ellipse cx="30.5" cy="20" rx="4" ry="2.2" fill={c.detalhe} transform="rotate(20 30.5 20)" />
          <g fill={c.pelagem} stroke="#cfc6b6" strokeWidth=".6">
            <circle cx="13" cy="12.5" r="5.5" />
            <circle cx="20" cy="10" r="6" />
            <circle cx="27" cy="12.5" r="5.5" />
            <circle cx="12" cy="18" r="4.2" />
            <circle cx="28" cy="18" r="4.2" />
          </g>
          <path d="M14.5 15.5h11l-1.4 13.2c-.4 3-2.3 4.8-4.1 4.8s-3.7-1.8-4.1-4.8z" fill={c.detalhe} />
          <circle cx="17.4" cy="20.5" r="1.4" fill="#fff" />
          <circle cx="22.6" cy="20.5" r="1.4" fill="#fff" />
          <circle cx="17.4" cy="20.7" r=".7" fill="#1f1a17" />
          <circle cx="22.6" cy="20.7" r=".7" fill="#1f1a17" />
          <path d="M18.5 29.5 20 30.6l1.5-1.1" stroke="#e7b7a5" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d="M14.5 10.5 15 3.5l4 5.2zM25.5 10.5 25 3.5l-4 5.2z" fill={c.pelagem} stroke={c.detalhe} strokeWidth=".8" strokeLinejoin="round" />
          <path d="M14 10c3-3.2 9-3.2 12 0 1 1.1 1.4 2.6 1.3 4.1l-1 13c-.3 3.6-2.6 6.4-6.3 6.4s-6-2.8-6.3-6.4l-1-13c-.1-1.5.3-3 1.3-4.1z" fill={c.pelagem} stroke={c.detalhe} strokeWidth=".8" />
          <path d="M17 6.5c1.5 2.5 4.5 2.5 6 0-.4 3-1.6 5-3 5.5-1.4-.5-2.6-2.5-3-5.5z" fill={c.detalhe} />
          <path d="M19 14h2l.6 9h-3.2z" fill="#f4efe6" opacity=".85" />
          <ellipse cx="20" cy="29" rx="5.2" ry="3.8" fill={c.detalhe} opacity=".55" />
          <circle cx="18" cy="29.4" r=".8" fill="#1f1a17" />
          <circle cx="22" cy="29.4" r=".8" fill="#1f1a17" />
          <circle cx="15.6" cy="16.5" r="1.3" fill="#1f1a17" />
          <circle cx="24.4" cy="16.5" r="1.3" fill="#1f1a17" />
        </g>
      )}
    </svg>
  );
}
