# Acessibilidade no Private Host

## Nosso compromisso

Queremos que pessoas com deficiência possam escrever e enviar mensagens pelo teclado e saber se o envio foi confirmado, inclusive quando se usa ampliação ou um leitor de tela. A documentação e os canais de contribuição também devem ser acessíveis.

Usamos as [WCAG 2.2, nível AA](https://www.w3.org/TR/WCAG22/) como meta para o conteúdo web. Ainda não há uma avaliação completa de conformidade.

## Encontrou uma barreira?

[Abra um relato de acessibilidade](https://github.com/Malnati/private-host/issues/new?template=acessibilidade.yml) e conte qual tarefa tentou fazer, onde encontrou dificuldade e o que ajudaria. Se quiser, inclua a versão do aplicativo, o sistema, o navegador ou terminal e a tecnologia assistiva utilizada. Basta uma descrição em texto. Imagens são opcionais e você não precisa informar deficiência ou diagnóstico.

A issue é pública. Use dados fictícios. Se a barreira também expuser informações privadas, siga a [política de segurança](SECURITY.md).

A manutenção prioriza barreiras que impedem a tarefa e considera as alternativas disponíveis. Acompanhe o andamento na própria issue e, se puder, confirme se a correção resolveu o problema.

## Ambientes de uso e testes

A página exige um navegador com JavaScript e uma sessão do Cloudflare Access. Os testes usam Chromium com larguras de tela diferentes e respostas simuladas do provedor. A autenticação externa fica fora desses testes.

Os testes automatizados verificam o funcionamento do projeto. A compatibilidade com leitores de tela precisa de verificação manual em cada ambiente.

## Limitações conhecidas e alternativas

- O campo **Message** aceita até 16.384 bytes. Um caractere pode ocupar vários bytes. O contador não anuncia cada alteração automaticamente. Se **Send** estiver desativado, confira se há texto além de espaços e se o total está dentro do limite.
- Se a sessão expirar, preserve o rascunho em local seguro antes de recarregar. Se o envio ficar sem confirmação, verifique a caixa antes de reenviar para evitar duplicatas.

## Como verificar mudanças

No formulário local com o provedor simulado, navegue de **Message** até **Send** pelo teclado. Confira o foco visível e a leitura do rótulo com tecnologia assistiva. Amplie a página a 200% e verifique se o botão e o retorno do envio continuam visíveis.

Simule uma demora e uma recusa. O estado de envio, o erro e a possibilidade de tentar novamente devem ser perceptíveis sem depender de cor. Confira se o rascunho continua disponível e evite envios repetidos.

Use títulos em ordem lógica, links descritivos e alternativas em texto para imagens e diagramas. Confira se a informação continua compreensível sem cor. Registre no pull request o ambiente, as etapas verificadas e as limitações do teste. Ao mudar os requisitos ou resolver uma barreira, atualize esta declaração com a manutenção do projeto.
