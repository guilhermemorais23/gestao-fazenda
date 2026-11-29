import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Não anuncia "X-Powered-By: Next.js".
  poweredByHeader: false,
  // O navegador só fala com :3000; o Next repassa /api/* para a API local.
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://127.0.0.1:4000/api/:path*" }];
  },
};

export default nextConfig;
