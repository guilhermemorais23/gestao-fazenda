import type { MetadataRoute } from "next";

// Parte 10: a demo fica na internet só para o cliente; nenhum buscador deve indexar.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
