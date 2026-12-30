# Segurança do Private Host

**Não publique detalhes de uma possível vulnerabilidade em issues, pull requests, comentários ou logs de CI.**

## Como comunicar um problema

Consulte a aba [Security](https://github.com/Malnati/private-host/security). Se a opção **Report a vulnerability** estiver disponível, use o formulário privado do GitHub.

Se não conseguir usar o formulário, [peça à manutenção um canal privado](https://github.com/Malnati/private-host/issues/new?title=Solicitar%20canal%20privado&body=Por%20favor%2C%20indiquem%20um%20canal%20privado%20para%20contato.). Esse pedido é **público**. Envie apenas o pedido de contato e aguarde um meio confidencial antes de compartilhar informações.

No canal privado, informe a versão ou o commit, o ambiente, o impacto e os passos mínimos para reproduzir o problema com dados fictícios. Se uma credencial real tiver sido exposta, avise o responsável pela instalação para revogá-la ou substituí-la imediatamente.

## Escopo e versões

O escopo inclui a página de envio, a validação de sessão e origem no Worker e a publicação via `/api/send`. Proteja especialmente cookies e JWTs do Access, o segredo `PUBLISHER_TOKEN` e o texto dos rascunhos e envios. Teste apenas em ambiente próprio ou autorizado.

A referência para investigar falhas é a branch `main`. Se você usa uma versão anterior, informe qual. Não há garantia de correção retroativa para cada versão.

## Acompanhamento

A manutenção avalia o impacto e pode pedir mais informações no canal privado. Combine a divulgação com a manutenção para que as pessoas afetadas possam aplicar a correção ou mitigação. Para erros funcionais sem implicações de segurança, consulte o [guia de suporte](SUPPORT.md).
