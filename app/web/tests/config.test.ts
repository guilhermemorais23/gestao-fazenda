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

test("porta só de 1 a 65535, sem zero à esquerda", () => {
  assert.equal(urlDaApi("http://127.0.0.1:4000"), "http://127.0.0.1:4000");
  assert.equal(urlDaApi("http://127.0.0.1:65535"), "http://127.0.0.1:65535");
  assert.equal(urlDaApi("http://127.0.0.1:8"), "http://127.0.0.1:8");
  assert.equal(urlDaApi("http://127.0.0.1:00080"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1:0"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1:"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1:65536"), API_PADRAO);
  assert.equal(urlDaApi("http://127.0.0.1:123456"), API_PADRAO);
});
