import type { NextConfig } from "next";
import { urlDaApi } from "./lib/config.ts";

// API_URL troca a porta da API (padrão http://127.0.0.1:4000), sempre nesta máquina.
const API = urlDaApi(process.env.API_URL);

const nextConfig: NextConfig = {
  // Não anuncia "X-Powered-By: Next.js".
  poweredByHeader: false,
  // O navegador só fala com o site; o Next repassa /api/* para a API local.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};

export default nextConfig;
