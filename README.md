# Private Host

<p align="center">
  <a href="https://private-host.aneety.com/">private-host.aneety.com</a><br>
  <a href="https://private-host.aneety.com/">
    <img src="docs/private-host-qr.svg" alt="QR Code para abrir o Private Host" width="185" height="185">
  </a>
</p>

Entre pelo Cloudflare Access, escreva no campo **Message** e clique em **Send**. A página simula o publicador `dev` do ambiente de desenvolvimento. As mensagens chegam à caixa real dos aparelhos aprovados em `private`.

## Receber no PWA

1. No [Private Subscriber](https://private-subscriber.aneety.com), configure o servidor `https://private-topic.aneety.com`. Use um convite do [painel administrativo](https://private-dashboard.aneety.com) para vincular o aparelho e aprove-o no painel.
2. Envie um texto de até 16.384 bytes. O Worker conserva espaços e quebras de linha. O navegador bloqueia um segundo envio durante a operação.
3. Abra a caixa do PWA e selecione a mensagem. A confirmação na página indica que o provedor criou as cópias cifradas. A leitura requer autenticação no aparelho. Os avisos Web Push dependem da permissão de notificações.

| Ocorrência            | Ação                                                                   |
| --------------------- | ---------------------------------------------------------------------- |
| Sessão expirada       | Copie o rascunho, recarregue a página e entre novamente pelo Access.   |
| Nenhum aparelho ativo | Pareie e aprove um aparelho antes de repetir o envio.                  |
| Publicação recusada   | Confira a credencial de `dev` e a permissão no tópico ativo `private`. |
| Envio sem confirmação | Verifique a caixa antes de tentar novamente para evitar uma duplicata. |

## Configuração de produção

- Proteja todo o domínio `private-host.aneety.com` no Cloudflare Access com a aplicação self-hosted `private-host`, sessão de 24 horas e a política de e-mail autorizada. Mantenha `workers.dev` e URLs de prévia desativados. Confira o AUD em [wrangler.json](wrangler.json) e o emissor em [src/handler.js](src/handler.js) ao trocar a aplicação. O Worker verifica o JWT do Access na página e na API. A política do Access determina as pessoas admitidas.
- No [private-topic](https://github.com/Malnati/private-topic/blob/main/docs/devops.md), mantenha a lista completa de publicadores no gerenciador de segredos. Adicione o ID `dev` com um token aleatório exclusivo de 32 bytes em hexadecimal ao secret `PUBLISHERS`. Preserve os demais registros. No painel, acrescente `dev` aos IDs autorizados de `private`, preservando as demais permissões.
- Em **Workers & Pages → private-host → Settings → Variables and Secrets**, grave somente o token de `dev` no secret `PUBLISHER_TOKEN`. Nunca use o token administrativo. O vínculo de serviço `TOPIC` aponta para a entrada padrão do provedor. O Worker converte `POST /api/send` de mesma origem em `POST https://private-topic.aneety.com/private` com texto UTF-8 e Bearer. O navegador não recebe o segredo.

## Testar e publicar

Use Node.js 22.19 ou mais recente e Chromium. Defina `CHROMIUM` se o executável estiver fora de `/usr/bin/chromium`.

```sh
npm ci
npm test
npm run build
```

A suíte usa chaves descartáveis, respostas simuladas de Access e do provedor, Chromium e o pacote do Wrangler em Miniflare. Os testes de publicação executam um substituto local do Wrangler. Nenhum teste precisa das credenciais de produção.

O [GitHub Actions](.github/workflows/tests.yml) executa a suíte completa com Chromium nos pull requests e na `main`. O Workers Builds usa Node.js 24 na raiz do repositório e executa `npm run test:worker && npm run build` sem depender do navegador. O comando de produção é `npx wrangler deploy --config wrangler.json --keep-vars`. Confira em **Workers & Pages → private-host → Builds** se o commit publicado corresponde à `main`.

Para publicar manualmente, autentique o Wrangler na conta do Worker, confira os segredos e execute `npm run deploy`. Em uma janela privada, confira o redirecionamento para Access. Depois entre com a conta permitida, envie uma mensagem identificável e abra-a no PWA. Se necessário, restaure a versão anterior em **Deployments** e confira novamente a política de acesso e os vínculos.

## Comunidade

Use o [GitHub Discussions](https://github.com/Malnati/private-host/discussions) para [tirar dúvidas](https://github.com/Malnati/private-host/discussions/categories/q-a) ou [debater ideias](https://github.com/Malnati/private-host/discussions/categories/ideas).

Consulte o [guia de suporte](SUPPORT.md) e a [declaração de acessibilidade](ACCESSIBILITY.md). Se uma barreira dificultar uma tarefa, [relate o problema](https://github.com/Malnati/private-host/issues/new?template=acessibilidade.yml).

Para propor mudanças, leia [como contribuir](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md).

**Suspeita de vulnerabilidade?** Siga a [política de segurança](SECURITY.md) antes de abrir uma issue.
