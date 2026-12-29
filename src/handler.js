import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";

const origin = "https://private-host.aneety.com";
const issuer = "https://malnati-access.cloudflareaccess.com";
const destination = "https://private-topic.aneety.com/private";
const maxBytes = 16384;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};
const fail = (status, error) => Response.json({ error }, { status, headers });
const denied = () =>
  fail(
    403,
    "Sessão inválida. Recarregue a página pelo endereço oficial e entre pelo Access.",
  );
const uncertain = (status = 502) =>
  fail(
    status,
    "Envio sem confirmação. Confira a caixa no PWA antes de reenviar.",
  );

function render(page) {
  const nonce = crypto.randomUUID();
  return new Response(page.replaceAll("__NONCE__", nonce), {
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
    },
  });
}

async function publish(request, env) {
  if (request.headers.get("Origin") !== origin) return denied();
  if (
    request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !==
    "text/plain"
  )
    return fail(415, "Formato inválido. Envie texto simples em UTF-8.");
  if (!env.TOPIC || !/^[!-~]{32,256}$/.test(env.PUBLISHER_TOKEN ?? ""))
    return fail(
      503,
      "Publicador indisponível. Confira TOPIC e PUBLISHER_TOKEN no Worker.",
    );

  let message = "";
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    for await (const chunk of request.body ?? []) {
      size += chunk.byteLength;
      if (size > maxBytes)
        return fail(
          413,
          "Mensagem muito longa. Reduza o texto para até 16.384 bytes.",
        );
      message += decoder.decode(chunk, { stream: true });
    }
    message += decoder.decode();
  } catch {
    return fail(400, "Texto inválido. Envie uma mensagem em UTF-8.");
  }
  if (!message.trim())
    return fail(400, "Mensagem vazia. Digite o texto antes de enviar.");

  // Never forward incoming cookies, identity headers or a client-selected destination.
  try {
    const result = await env.TOPIC.fetch(
      new Request(destination, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: "Bearer " + env.PUBLISHER_TOKEN,
          "Content-Type": "text/plain; charset=utf-8",
        },
        body: message,
      }),
    );
    if (result.status === 409)
      return fail(
        409,
        "Nenhum aparelho ativo. Pareie o PWA e aprove o aparelho no painel.",
      );
    if ([401, 403, 404].includes(result.status))
      return fail(
        502,
        "Publicação recusada. Confira a credencial de dev e sua autorização no tópico private.",
      );
    if (result.status !== 201) return uncertain();
    const { id, expires } = await result.json();
    if (
      typeof id !== "string" ||
      !/^[a-f0-9]{32}$/.test(id) ||
      !Number.isSafeInteger(expires) ||
      expires <= 0
    )
      return uncertain();
    return Response.json({ id, expires }, { status: 201, headers });
  } catch (error) {
    return uncertain(error?.name === "TimeoutError" ? 504 : 502);
  }
}

export function createHandler(page, audience, fetchKeys = fetch) {
  const keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"), {
    [customFetch]: fetchKeys,
  });
  return async (request, env) => {
    const url = new URL(request.url);
    const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
    if (url.origin !== origin || !audience || !assertion) return denied();
    try {
      const { payload } = await jwtVerify(assertion, keys, {
        issuer,
        audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp"],
      });
      if (payload.type !== "app") return denied();
    } catch {
      return denied();
    }
    if (url.search || !["/", "/api/send"].includes(url.pathname))
      return fail(404, "Rota inválida. Volte à página inicial.");
    const home = url.pathname === "/";
    if (request.method !== (home ? "GET" : "POST"))
      return fail(405, "Método inválido. Use o formulário da página inicial.");
    return home ? render(page) : publish(request, env);
  };
}
