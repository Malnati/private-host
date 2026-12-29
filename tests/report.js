// Keep assertion data, request bodies, credentials and stacks out of CI logs.
export default async function* report(events) {
  let passed = 0;
  const failures = [];
  for await (const { type, data } of events) {
    if (type === "test:pass") passed++;
    if (type === "test:fail") {
      failures.push(
        `${data.file?.split("/").pop()} (${data.line}) — ${data.name.split("/").pop()}`,
      );
    }
  }
  if (!passed || failures.length) {
    yield `ERRO — ${passed} aprovados, ${failures.length} falhas. Revise os casos abaixo, confira Node e Chromium e repita npm test.\n${failures.join("\n")}\n`;
  } else {
    yield `OK — ${passed} testes aprovados. Valide o pacote com npm run build antes de publicar.\n`;
  }
}
