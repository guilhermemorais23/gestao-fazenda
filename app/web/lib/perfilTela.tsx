"use client";

import { createContext, useContext } from "react";
import type { Perfil } from "./tipos.ts";

// v1.1.1: o perfil de quem está logado, para peças de formulário (ex.: o "+" de cadastro só aparece
// para o administrador). null = sem login (testes locais sem auth).
export const PerfilTela = createContext<Perfil | null>(null);
export const usePerfilTela = () => useContext(PerfilTela);
