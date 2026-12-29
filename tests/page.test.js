import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
});
after(async () => browser?.close());

async function open(t, reply, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const calls = [];
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (req.url() === "https://private-host.aneety.com/") {
      return route.fulfill({
        contentType: "text/html",
        body: readFileSync("src/index.html", "utf8"),
      });
    }
    calls.push([req.method(), req.url(), req.postData()]);
    return reply ? reply(route) : route.abort();
  });
  await page.goto("https://private-host.aneety.com/");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  return {
    page,
    calls,
    field: page.getByRole("textbox", { name: /message/i }),
    button: page.getByRole("button", { name: "Send", exact: true }),
    status: page.locator("#status"),
  };
}
test("publicação no celular trava o reenvio até receber o comprovante", async (t) => {
  let release;
  const wait = new Promise((resolve) => {
    release = resolve;
  });
  const { page, field, button, calls, status } = await open(
    t,
    async (route) => {
      await wait;
      await route.fulfill({
        status: 201,
        json: { id: "a".repeat(32), expires: 2000000000 },
      });
    },
  );
  await field.fill("Olá 👋");
  await button.click();
  assert.ok(await page.locator("button").isDisabled());
  assert.ok(await field.evaluate((x) => x.readOnly || x.disabled));
  await page.locator("form").evaluate((form) => form.requestSubmit());
  release();
  await status.filter({ hasText: /publicada/i }).waitFor();
  assert.deepEqual(calls, [
    ["POST", "https://private-host.aneety.com/api/send", "Olá 👋"],
  ]);
  assert.equal(await field.inputValue(), "");
  assert.ok(await button.isDisabled());
});
for (const text of ["  ", "ç".repeat(8193)]) {
  test(
    "bloqueia entrada " + (text.trim() ? "longa" : "em branco"),
    async (t) => {
      const { field, button, calls } = await open(t);
      await field.fill(text);
      assert.ok(await button.isDisabled());
      assert.equal(calls.length, 0);
    },
  );
}
for (const [name, response, pattern] of [
  [
    "sem aparelho",
    { status: 409, json: { error: "Aprove um aparelho." } },
    /aprove/i,
  ],
  ["sem conexão", null, /confira/i],
  [
    "sessão expirada",
    { status: 403, body: "<html>login</html>" },
    /recarregue/i,
  ],
  ["sem comprovante", { status: 201, json: {} }, /confira/i],
]) {
  test("preserva rascunho e libera nova tentativa — " + name, async (t) => {
    const { field, button, status, calls } = await open(
      t,
      response ? (r) => r.fulfill(response) : null,
      1280,
    );
    await field.fill("rascunho");
    await button.click();
    await status.filter({ hasText: pattern }).waitFor();
    assert.equal(await field.inputValue(), "rascunho");
    assert.ok(await button.isEnabled());
    assert.equal(calls.length, 1);
  });
}
