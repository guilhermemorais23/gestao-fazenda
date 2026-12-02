import type { NextConfig } from "next";
import { urlDaApi } from "./lib/config.ts";

// API_URL troca a porta da API (padrão http://127.0.0.1:4000), sempre nesta máquina.
const API = urlDaApi(process.env.API_URL);

const nextConfig: NextConfig = {
  // Não anuncia "X-Powered-By: Next.js".
  poweredByHeader: false,
  // Parte 10: a demo na internet não deve ir para buscadores (junto com app/robots.ts).
  async headers() {
    // Segurança: ninguém põe o site num iframe (clickjacking) e o navegador não "adivinha" tipos.
    // HSTS só vale em HTTPS (o navegador ignora em http://127.0.0.1).
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=15552000" },
        ],
      },
    ];
  },
  // O navegador só fala com o site; o Next repassa /api/* para a API local.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};

export default nextConfig;
