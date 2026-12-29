import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { createHandler } from "../src/handler.js";

const host = "https://private-host.aneety.com";
const issuer = "https://malnati-access.cloudflareaccess.com";
const audience = "test-application";
const token = "x".repeat(64);
const { privateKey, publicKey } = await generateKeyPair("RS256");
const key = { ...(await exportJWK(publicKey)), kid: "one" };
const receipt = { id: "a".repeat(32), expires: 2000000000 };
const sign = (claims = {}, signingKey = privateKey) =>
  new SignJWT({
    iss: issuer,
    aud: [audience],
    type: "app",
    email: "user@example.org",
    exp: Math.floor(Date.now() / 1000) + 300,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "one" })
    .sign(signingKey);
const jwt = await sign();

function setup(
  reply = () => Response.json(receipt, { status: 201 }),
  keys = () => Response.json({ keys: [key] }),
) {
  const calls = [],
    lookups = [];
  const handle = createHandler(
    '<html><script nonce="__NONCE__"></script></html>',
    audience,
    async (url) => {
      lookups.push(String(url));
      return keys();
    },
  );
  const env = {
    PUBLISHER_TOKEN: token,
    TOPIC: {
      fetch(req) {
        calls.push(req);
        return reply();
      },
    },
  };
  async function send({
    path = "/api/send",
    base = host,
    method = "POST",
    assertion = jwt,
    headers = {},
    body = "teste",
  } = {}) {
    return handle(
      new Request(base + path, {
        method,
        headers: {
          "Cf-Access-Jwt-Assertion": assertion,
          Origin: host,
          "Content-Type": "text/plain;charset=UTF-8",
          ...headers,
        },
        body: method === "POST" ? body : undefined,
      }),
      env,
    );
  }
  return { send, env, calls, lookups };
}

test("a página exige sessão válida, usa JWKS em cache e troca nonce a cada abertura", async () => {
  const { send, calls, lookups } = setup();
  const open = () => send({ path: "/", method: "GET" });
  const a = await open(),
    b = await open();
  assert.equal(a.status, 200);
  assert.match(a.headers.get("content-type"), /text\/html/);
  assert.match(a.headers.get("cache-control"), /no-store/);
  const html = await a.text();
  const nonce = html.match(/nonce="([\w-]+)"/)[1];
  assert.notEqual(nonce, "__NONCE__");
  assert.ok(
    a.headers.get("content-security-policy").includes("'nonce-" + nonce + "'"),
  );
  assert.notEqual(html, await b.text());
  assert.deepEqual(lookups, [issuer + "/cdn-cgi/access/certs"]);
  assert.equal(calls.length, 0);
});

for (const [name, assertion] of Object.entries({
  ausente: "",
  adulterado: await sign({}, (await generateKeyPair("RS256")).privateKey),
  expirado: await sign({ exp: 1 }),
  semExpiracao: await sign({ exp: undefined }),
  emissor: await sign({ iss: "https://example.org" }),
  audiencia: await sign({ aud: "other" }),
  tipo: await sign({ type: "org" }),
  futuro: await sign({ nbf: 4000000000 }),
})) {
  test("nega página e publicação com token " + name, async () => {
    const { send, calls } = setup();
    assert.equal(
      (await send({ path: "/", method: "GET", assertion })).status,
      403,
    );
    assert.equal((await send({ assertion })).status, 403);
    assert.equal(calls.length, 0);
  });
}

for (const keys of [
  () => {
    throw Error(token);
  },
  () => Response.json({ keys: [] }),
]) {
  test("falha fechada se o Access não fornecer chave válida", async () => {
    const { send, calls } = setup(undefined, keys);
    const res = await send();
    assert.equal(res.status, 403);
    assert.ok(!(await res.text()).includes(token));
    assert.equal(calls.length, 0);
  });
}

for (const [name, body] of [
  ["texto", "  olá 🔒\nlinha 2 "],
  ["limite", "ç".repeat(8192)],
]) {
  test(
    "encaminha apenas " + name + " e credencial dev ao tópico fixo",
    async () => {
      const { send, calls } = setup(() =>
        Response.json({ ...receipt, extra: token }, { status: 201 }),
      );
      const res = await send({
        body,
        headers: { Authorization: "Bearer fake", Cookie: "session=abc" },
      });
      assert.equal(res.status, 201);
      assert.deepEqual(await res.json(), receipt);
      assert.match(res.headers.get("cache-control"), /no-store/);
      assert.equal(calls.length, 1);
      const [req] = calls;
      assert.equal(req.url, "https://private-topic.aneety.com/private");
      assert.equal(req.method, "POST");
      assert.equal(req.redirect, "manual");
      assert.equal(req.headers.get("authorization"), "Bearer " + token);
      assert.match(req.headers.get("content-type"), /^text\/plain/);
      for (const name of ["cookie", "origin", "cf-access-jwt-assertion"])
        assert.ok(!req.headers.has(name));
      assert.equal(await req.text(), body);
    },
  );
}
for (const [name, params, status] of [
  ["domínio alternativo", { base: "https://test.workers.dev" }, 403],
  ["HTTP", { base: "http://private-host.aneety.com" }, 403],
  ["origem cruzada", { headers: { Origin: "https://elsewhere.test" } }, 403],
  ["origem ausente", { headers: { Origin: "" } }, 403],
  ["rota desconhecida", { path: "/admin" }, 404],
  ["troca de tópico", { path: "/api/send?topic=x" }, 404],
  ["método GET", { method: "GET" }, 405],
  ["POST na página", { path: "/" }, 405],
  ["JSON", { headers: { "Content-Type": "application/json" } }, 415],
  ["UTF-8 inválido", { body: new Uint8Array([255]) }, 400],
  ["vazio", { body: null }, 400],
  ["espaços", { body: " \n " }, 400],
  ["excesso de bytes", { body: "ç".repeat(8193) }, 413],
]) {
  test("recusa " + name + " sem publicar", async () => {
    const { send, calls } = setup();
    const res = await send(params);
    assert.equal(res.status, status);
    assert.ok((await res.json()).error);
    assert.equal(calls.length, 0);
  });
}
for (const name of ["TOPIC", "PUBLISHER_TOKEN"]) {
  test("interrompe sem " + name, async () => {
    const { env, send, calls } = setup();
    delete env[name];
    assert.equal((await send()).status, 503);
    assert.equal(calls.length, 0);
  });
}
for (const [reason, reply, status, action] of [
  ["sem aparelho", () => new Response(token, { status: 409 }), 409, /aprove/i],
  ["sem permissão", () => new Response(token, { status: 403 }), 502, /dev/],
  ["redirecionamento", () => Response.redirect(host), 502, /confira/i],
  ["status incorreto", () => Response.json(receipt), 502, /confira/i],
  [
    "id inválido",
    () => Response.json({ ...receipt, id: 1 }, { status: 201 }),
    502,
    /confira/i,
  ],
  [
    "sem prazo",
    () => Response.json({ id: receipt.id }, { status: 201 }),
    502,
    /confira/i,
  ],
  [
    "corpo inválido",
    () => new Response(token, { status: 201 }),
    502,
    /confira/i,
  ],
  [
    "timeout",
    () => {
      throw new DOMException(token, "TimeoutError");
    },
    504,
    /confira/i,
  ],
  [
    "indisponível",
    () => {
      throw Error(token);
    },
    502,
    /confira/i,
  ],
]) {
  test("não repete nem vaza dados do provedor — " + reason, async () => {
    const { send, calls } = setup(reply);
    const res = await send();
    assert.equal(res.status, status);
    const { error } = await res.json();
    assert.match(error, action);
    assert.ok(!error.includes(token));
    assert.equal(calls.length, 1);
  });
}
