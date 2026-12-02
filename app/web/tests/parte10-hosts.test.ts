import { test } from "node:test";
import assert from "node:assert/strict";
import { HOSTS_LOCAIS, hostPermitido, lerHostsExtras } from "../lib/hosts.ts";

test("sem FAZENDA_HOSTS: nenhum host extra e só os 3 locais passam", () => {
  assert.deepEqual(lerHostsExtras({}), []);
  assert.deepEqual(lerHostsExtras({ FAZENDA_HOSTS: "" }), []);
  assert.deepEqual([...HOSTS_LOCAIS], ["127.0.0.1", "localhost", "[::1]"]);
  for (const h of ["127.0.0.1", "127.0.0.1:3000", "localhost", "LOCALHOST:3200", "[::1]", "[::1]:3000"]) {
    assert.equal(hostPermitido(h), true, h);
  }
  for (const h of ["x.up.railway.app", "evil.com", "127.0.0.2", "", null, undefined, "localhost.evil.com"]) {
    assert.equal(hostPermitido(h), false, String(h));
  }
});

test("lê FAZENDA_HOSTS em minúsculas, sem espaços e sem porta", () => {
  assert.deepEqual(lerHostsExtras({ FAZENDA_HOSTS: " X.Up.Railway.App , outro.local:443 " }), ["x.up.railway.app", "outro.local"]);
  assert.deepEqual(lerHostsExtras({ FAZENDA_HOSTS: "a.com,a.com" }), ["a.com"]);
});

test("descarta curinga, caminho, esquema, espaço interno e entrada vazia", () => {
  const extras = lerHostsExtras({ FAZENDA_HOSTS: "*,evil.com:80/x,https://a.com,a b.com,,*.up.railway.app,x_y.com," + "a".repeat(101) });
  assert.deepEqual(extras, []);
});

test("com extra: o host exato passa, outro do mesmo domínio dá recusa", () => {
  const extras = lerHostsExtras({ FAZENDA_HOSTS: "x.up.railway.app" });
  assert.equal(hostPermitido("x.up.railway.app", extras), true);
  assert.equal(hostPermitido("X.UP.RAILWAY.APP:443", extras), true);
  assert.equal(hostPermitido("y.up.railway.app", extras), false);
  assert.equal(hostPermitido("up.railway.app", extras), false);
  assert.equal(hostPermitido("x.up.railway.app.evil.com", extras), false);
  assert.equal(hostPermitido("x.up.railway.app/x", extras), false);
  // Os locais continuam valendo.
  assert.equal(hostPermitido("localhost:3000", extras), true);
});

test("Host muito longo ou malformado é recusado", () => {
  assert.equal(hostPermitido("a".repeat(101)), false);
  assert.equal(hostPermitido("localhost:abc"), false);
  assert.equal(hostPermitido("user@localhost"), false);
});

test("FAZENDA_HOSTS no site usa a mesma regra da API: sem ponto solto nem rótulo vazio", () => {
  assert.deepEqual(lerHostsExtras({ FAZENDA_HOSTS: ".,a..b,.up.railway.app,x.up.railway.app." }), []);
  assert.deepEqual(lerHostsExtras({ FAZENDA_HOSTS: "fazenda-horizonte.up.railway.app" }), ["fazenda-horizonte.up.railway.app"]);
});
