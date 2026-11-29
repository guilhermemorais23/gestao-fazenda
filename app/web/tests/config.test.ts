import { test } from "node:test";
import assert from "node:assert/strict";
import { API_PADRAO, urlDaApi } from "../lib/config.ts";

test("sem API_URL usa a API local padrão", () => {
  assert.equal(API_PADRAO, "http://127.0.0.1:4000");
  assert.equal(urlDaApi(undefined), API_PADRAO);
  assert.equal(urlDaApi(""), API_PADRAO);
});

test("aceita outra porta na própria máquina (sem barra no fim)", () => {
  assert.equal(urlDaApi("http://127.0.0.1:4100"), "http://127.0.0.1:4100");
  assert.equal(urlDaApi("http://127.0.0.1:4100/"), "http://127.0.0.1:4100");
  assert.equal(urlDaApi("http://localhost:4100"), "http://localhost:4100");
});

test("recusa endereço fora da máquina ou com caminho e volta ao padrão", () => {
  assert.equal(urlDaApi("http://10.0.0.5:4000"), API_PADRAO);
  assert.equal(urlDaApi("https://exemplo.com"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1.exemplo.com:4000"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1:4000/outra"), API_PADRAO);
  assert.equal(urlDaApi("javascript:alert(1)"), API_PADRAO);
});
