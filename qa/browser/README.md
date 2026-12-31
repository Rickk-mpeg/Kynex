# QA de navegador (0.6A)

Testa a exportação real do KYNEX com Playwright, dois perfis Chromium (desktop e
emulação móvel) e Lighthouse CI. As dependências ficam neste pacote separado,
não são incorporadas ao bundle do aplicativo. Node 24, npm, ambiente descartável.
Não é homologação de Android/iOS físico e não comprova login Google real.

## Executar

Na raiz, em uma cópia sem configuração de produção:

```sh
npm ci
# Não usar variáveis ou credenciais reais de Auth ou Social.
EXPO_PUBLIC_SUPABASE_URL="" EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="" EXPO_PUBLIC_SOCIAL_URL="" EXPO_PUBLIC_SOCIAL_KEY="" npm run build:web
node scripts/check-release.mjs
cd qa/browser
npm ci
npx playwright install chromium
npm test
CHROME_PATH="$(node -p "require('playwright').chromium.executablePath()")" npm run lighthouse
```

Pode-se indicar um Chromium compatível já instalado por `KYNEX_QA_CHROME` e
`CHROME_PATH`. Use somente binário de origem confiável. O servidor HTTP fica
restrito a 127.0.0.1, não hospeda produção, não abre portas externas e não usa o
Supabase hospedado. Não executar contra conta real. O smoke usa perfis e fichas
sintéticos; os dois contextos são partições locais independentes, **não** duas
contas autenticadas. Cada teste começa com armazenamento vazio.

Ações do GitHub: workflow separado, sem segredos, builds locais, uma execução
por PR/SHA com cancelamento de anteriores, limite de 15 minutos, artefatos do
repositório privado por 3 dias. Não publica preview nem produção. LHCI salva
relatórios no disco, não usa serviço público. Limites de desempenho iniciais
são provisórios; registrar medições e justificar qualquer alteração, não baixar
thresholds apenas para passar.

## Backend descartável

Os testes de SQL já existentes permanecem obrigatórios:
`node scripts/test-db.mjs`, PGlite, todas as migrações e testes de isolamento.
Para uma integração real de Auth/PostgREST/Mailpit, iniciar Supabase **local**
em uma cópia de teste com Docker/Supabase CLI, confirmar API em
127.0.0.1:54321 e Mailpit em 127.0.0.1:54324, usar a chave publicável
da instância local (não service role), executar a partir de apps/mobile:

```sh
npm run test:auth
node --env-file-if-exists=.env tests/community.local.mjs
```

Os scripts já se limitam a API/Mailpit locais e usam caixas fictícias
@example.com, incluindo confirmação, recuperação, amizade, grupos, mídia,
bloqueio, revogação e negação de acesso. Não usar `supabase db reset --linked`.
O browser smoke não simula aprovação dessas integrações. Expandir E2E Auth e
Social nos módulos 05/06 com backend isolado, sem afrouxar CSP ou validação
do ambiente de produção; E2E de atualização real de duas builds em 10.

## Ferramentas adicionais

- **WebKit**: avaliar na próxima rodada Windows/Linux/macOS; instalação do
  navegador e libs adicionais pode pesar em cotas. Safari em aparelho real
  continua obrigatório. Não classificar Chromium móvel como iOS.
- **Maestro**: útil para fluxos nativos em APK/IPA quando o build nativo for
  aprovado; a distribuição atual é PWA e não existe APK de entrega nesta fase.
  Adiado para a etapa Android nativa, sem serviço pago.
- **Storybook**: útil para isolamento visual, variantes, tokens, tema e
  acessibilidade; adicionar na 0.6 oficial após inventário e aprovação do design
  system. Validar compatibilidade Expo/RN antes de instalar. Não alterar
  runtime nem duplicar componentes só para esta ferramenta.

Relatórios: `playwright-report/`, `test-results/` e `.lighthouseci/`.
Revisar antes de compartilhar. Não anexar cookies, estado de login, dados
reais ou segredos a traces ou relatórios.
