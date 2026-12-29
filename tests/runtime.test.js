import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { spawnSync } from "node:child_process";

test("pacote do Wrangler valida Access e usa o binding somente após autenticação", async (t) => {
  const build = spawnSync(process.execPath, ["scripts/release.js", "build"]);
  assert.equal(build.status, 0);
  const config = JSON.parse(readFileSync("wrangler.json", "utf8"));
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.services[0].service, "private-topic");
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = { ...(await exportJWK(publicKey)), kid: "local" };
  const issuer = "https://malnati-access.cloudflareaccess.com";
  const sign = (aud) =>
    new SignJWT({
      iss: issuer,
      aud: [aud],
      type: "app",
      email: "example@example.org",
    })
      .setExpirationTime("5m")
      .setProtectedHeader({ alg: "RS256", kid: "local" })
      .sign(privateKey);
  let count = 0;
  const token = "test".repeat(16);
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      cf: false,
      workers: [
        {
          name: config.name,
          compatibilityDate: config.compatibility_date,
          modules: [
            { type: "ESModule", path: "dist/worker.js" },
            {
              type: "Text",
              path:
                "dist/" +
                readFileSync("dist/worker.js", "utf8").match(
                  /"\.\/([a-f0-9]+-index\.html)"/,
                )[1],
            },
          ],
          bindings: { ...config.vars, PUBLISHER_TOKEN: token },
          outboundService: (req) =>
            req.url === issuer + "/cdn-cgi/access/certs"
              ? Response.json({ keys: [key] })
              : new Response(null, { status: 404 }),
          serviceBindings: {
            [config.services[0].binding]: async (req) => {
              count++;
              assert.equal(req.headers.get("Authorization"), "Bearer " + token);
              assert.equal(await req.text(), "mensagem");
              return Response.json(
                { id: "1".repeat(32), expires: 2000000000 },
                { status: 201 },
              );
            },
          },
        },
      ],
    }),
  );
  t.after(() => mf.dispose());
  const worker = { fetch: (url, init) => mf.dispatchFetch(url, init) };
  const origin = "https://" + config.routes[0].pattern;
  const headers = {
    Origin: origin,
    "Cf-Access-Jwt-Assertion": await sign(config.vars.ACCESS_AUD),
  };
  assert.equal((await worker.fetch(origin)).status, 403);
  const page = await worker.fetch(origin, { headers });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(!html.includes("__NONCE__") && !html.includes(token));
  assert.match(html, /id="message"/);
  const send = (h) =>
    worker.fetch(origin + "/api/send", {
      method: "POST",
      headers: h,
      body: "mensagem",
    });
  assert.equal(
    (await send({ ...headers, "Cf-Access-Jwt-Assertion": await sign("wrong") }))
      .status,
    403,
  );
  assert.equal(
    (await send({ ...headers, Origin: "https://invalid.example" })).status,
    403,
  );
  assert.equal((await send(headers)).status, 201);
  assert.equal(count, 1);
});
