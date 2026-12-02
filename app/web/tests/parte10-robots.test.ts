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
  assert.deepEqual(todas.headers, [{ key: "X-Robots-Tag", value: "noindex" }]);
});
