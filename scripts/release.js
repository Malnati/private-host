import { spawnSync } from "node:child_process";

if (!["build", "deploy"].includes(process.argv[2])) {
  console.error("ERRO — Comando inválido. Use npm run build ou npm run deploy.");
  process.exit(1);
}
const build = process.argv[2] === "build";
const result = spawnSync(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "deploy",
    ...(build ? ["--dry-run", "--outdir", "dist"] : []),
  ],
  {
    encoding: "utf8",
    env: {
      ...process.env,
      CLOUDFLARE_API_TOKEN:
        process.env.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_KEY,
      WRANGLER_SEND_METRICS: "false",
    },
  },
);
if (result.status !== 0) {
  const code = (result.stderr + result.stdout).match(/\[code: (\d+)\]/)?.[1];
  console.error(
    `ERRO — Falha ${build ? "no pacote" : "na publicação"}${code ? " (Cloudflare " + code + ")" : ""}. Confira dependências, wrangler.json${build ? "" : " e permissões da conta"}. Execute npm run build antes de tentar novamente.`,
  );
  process.exitCode = 1;
} else if (build) {
  console.log(
    "OK — Pacote gerado em dist. Confira o domínio, o Access e a credencial de dev antes de publicar.",
  );
} else {
  console.log(
    "OK — Worker publicado. Valide o login em private-host.aneety.com e confira a entrega no PWA.",
  );
}
