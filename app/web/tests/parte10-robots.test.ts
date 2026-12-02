import { test } from "node:test";
import assert from "node:assert/strict";
import robots from "../app/robots.ts";
import nextConfig from "../next.config.ts";

test("robots.txt proíbe tudo para todos os buscadores", () => {
  assert.deepEqual(robots(), { rules: { userAgent: "*", disallow: "/" } });
});

test("todas as respostas levam X-Robots-Tag: noindex", async () => {
  assert.ok(nextConfig.headers, "next.config sem headers()");
  const regras = await nextConfig.headers();
  const todas = regras.find((r) => r.source === "/:path*");
  assert.ok(todas, "sem regra para todas as rotas");
  const mapa = Object.fromEntries(todas.headers.map((h) => [h.key, h.value]));
  assert.equal(mapa["X-Robots-Tag"], "noindex");
});

test("cabeçalhos de proteção: sem iframe de fora, sem sniff e HSTS", async () => {
  const regras = await nextConfig.headers!();
  const mapa = Object.fromEntries(regras.find((r) => r.source === "/:path*")!.headers.map((h) => [h.key, h.value]));
  assert.equal(mapa["X-Frame-Options"], "DENY");
  assert.equal(mapa["Content-Security-Policy"], "frame-ancestors 'none'");
  assert.equal(mapa["X-Content-Type-Options"], "nosniff");
  assert.match(mapa["Strict-Transport-Security"], /^max-age=\d+$/);
});
