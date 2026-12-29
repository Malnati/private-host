import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";

for (const mode of ["build", "deploy"]) {
  for (const code of [0, 1, 2]) {
    test(`resumo de ${mode} — saída ${code}`, (t) => {
      const dir = mkdtempSync(resolve(tmpdir(), "private-host-"));
      t.after(() => rmSync(dir, { force: true, recursive: true }));
      mkdirSync(resolve(dir, "node_modules/wrangler/bin"), { recursive: true });
      writeFileSync(
        resolve(dir, "node_modules/wrangler/bin/wrangler.js"),
        `
        if(process.argv.includes("--dry-run")!==${mode === "build"})process.exit(3);
        console.log("sensitive-test-data");
        console.error("stack trace",${code === 2 ? ' "[code: 10000]"' : '""'});
        process.exit(${code});
      `,
      );
      const r = spawnSync(
        process.execPath,
        [resolve("scripts/release.js"), mode],
        { cwd: dir, encoding: "utf8", env: {} },
      );
      assert.equal(r.status, code ? 1 : 0);
      const summary = (r.stdout + r.stderr).trim();
      assert.doesNotMatch(summary, /sensitive-test-data|stack trace|\n/);
      assert.match(
        summary,
        code ? /ERRO .*Confira/ : /OK .*Confira|OK .*Valide/,
      );
      if (code === 2) assert.match(summary, /10000/);
    });
  }
}

test("recusa comando ausente ou desconhecido antes de iniciar o Wrangler", () => {
  for (const args of [[], ["unexpected"]]) {
    const r = spawnSync(
      process.execPath,
      [resolve("scripts/release.js"), ...args],
      {
        cwd: tmpdir(),
        encoding: "utf8",
        env: {},
      },
    );
    assert.equal(r.status, 1);
    assert.match(r.stderr, /comando inválido/i);
  }
});
