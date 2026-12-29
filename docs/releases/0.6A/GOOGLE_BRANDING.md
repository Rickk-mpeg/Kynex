# Google — estado e checklist de branding (0.6A)

29/12/2026: GET da raiz de produção confirmou a metatag Search Console
`google-site-verification` com o conteúdo fornecido pelo proprietário.
GET release.json confirmou 0.5.8-rc.1 / b1c5c2a1ec20. A tag não comprova
propriedade validada, verificação OAuth aprovada, publicação do consentimento
ou que todos os usuários podem entrar com Google.

Na candidata, a página inicial institucional será
https://kynex.hcordeirobrito.workers.dev/apresentacao/. A raiz continua sendo
a PWA, para não interromper usuários instalados e links. As políticas existem
em /privacidade/ e /termos/. A página pública /suporte/ usa o contato já
documentado kynex.app@gmail.com. As três novas páginas ainda não foram
publicadas no Worker.

## Após gates de release e revisão humana

1. No [Search Console](https://search.google.com/search-console/welcome), conferir
   a propriedade de prefixo de URL da origem pública. Validar pelo método da
   metatag no HTML e registrar o resultado real. A presença no HTML não equivale
   ao resultado no console.
2. No [Google Auth Platform — Branding](https://console.cloud.google.com/auth/branding),
   selecionar o projeto certo, conferir nome KYNEX, contato, símbolo, página
   institucional, privacidade e termos. Conferir todos os domínios autorizados
   e os requisitos de propriedade. A possibilidade de validar domínio
   compartilhado dos provedores depende do console; não comprar domínio sem
   autorização e não alterar o callback do Supabase para contornar validação.
3. Conferir Audience e Data Access, manter apenas escopos mínimos de login
   (openid, email, profile). Verificar se há limitação de público de teste e
   se o projeto está em produção; não aumentar escopos ou liberar público
   enquanto privacidade e proteção de menores não estiverem revisadas.
4. Depois de os endereços finais responderem publicamente e estarem revisados,
   submeter a marca se necessário. Registrar status, data e eventuais pedidos
   do Google, sem credenciais. Aprovação depende do provedor.
5. No módulo 05/12, validar login real em contas sintéticas autorizadas e
   verificar callback, sessão e isolamento. Não usar contas pessoais para QA
   automatizado. Se o Google exigir domínio/serviço pago, retornar o bloqueio.

Fonte oficial consultada em 29/12/2026: [políticas de OAuth/branding](https://developers.google.com/identity/verification/authentication-policy-compliance)
e [verificação de marca](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification).
R04 segue externo; nenhum console, escopo, callback ou configuração Auth foi
alterado neste módulo. Não afirmar aprovação do Google.
