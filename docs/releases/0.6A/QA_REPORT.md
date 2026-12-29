# QA — baseline e estratégia

Preparação não equivale a teste funcional. CI da main anteriormente aprovado: [52421981158](https://github.com/Rickk-mpeg/Kynex/actions/runs/52421981158) (hotfix #16). Na árvore base: Node/Jest + React Native Testing Library, SQL PGlite, scanner, audit, typecheck/lint, build:web e check-release no workflow kynex.yml. Auth local e community.local.mjs existem, exigem ambiente local configurado; relatórios históricos atestam Chromium headless e backend descartável, não testes físicos. Na árvore não há configuração própria de Playwright/Lighthouse/Maestro/Storybook; package manifests não declaram essas ferramentas. Não confundir dependência transitiva ou teste histórico com suíte permanente. Instalação/configuração reservada para 02.

## Gate por módulo
- Baseline: npm ci, node scripts/secrets.mjs, npm audit --audit-level=high, npm run typecheck, npm run lint, npm test, npm run test:ios, node scripts/test-db.mjs, npm run build:web, node scripts/check-release.mjs.
- Playwright: Chromium mobile/desktop, dados sintéticos, serviços locais isolados, dois contextos e teste de isolamento, offline/reconexão, atualização sem perder sessão, auth local/conta/recuperação, grupos/revogação, treino/offensivas/descanso, flags/admin, backup, navegação e acessibilidade. Artefatos sem tokens/dados privados, retenção curta. Smoke CI respeitando cotas; suíte ampla manual/local se necessário. WebKit se viável; não declarar teste iOS físico.
- Lighthouse CI: páginas públicas, SEO, boas práticas, acessibilidade, orçamento de desempenho a definir pelo baseline, sem mascarar falhas; manter estado offline e tamanho do bundle. Maestro: avaliar necessidade quando APK disponível; Storybook: avaliar compatibilidade e custo para 0.6 UI; sem instalar indiscriminadamente.
- Banco: testes de migração/restore em descartável, autorização positiva e negativa, sem contas reais. Google real e recuperação externa somente com conta descartável autorizada, sem contornar controles. Homologação de dispositivo físico separada.
- Release: CI verde no SHA final, prévia, revisão segurança/privacidade, cotas, rollback, release.json e HTML real, metatag, rotas, SW, manifest. Bloqueio crítico = não publicar.

## Registro
| SHA | ID(s) | ambiente | comando/cenário | resultado | evidência/limitação |
|---|---|---|---|---|---|
| b1c5c2a1ec20 | baseline | produção | GET release.json | 0.5.8-rc.1 | consultado nesta preparação; não autentica usuário |
| b1c5c2a1ec20 | baseline | CI anterior | 52421981158 | sucesso registrado | não reexecutado nesta preparação |

Adicionar provas reais por módulo.

## Execução 01
Consulta via Chrome em release.json retornou 0.5.8-rc.1 / b1c5c2a1ec20. API Cloudflare confirmou Worker kynex 5d1a64f8-8d01-4819-995c-653edeca8891 com 100% do tráfego. Painel Supabase ujjanxahcznhbwvvwcgx, Free, main. SELECT apenas de metadados, 12 MB, 15 tabelas public/kynex_private, 0 sem RLS, 0 privadas com acesso direto anon/authenticated, 3 políticas, 0 buckets. refresh_duo existe, community_api, community_groups, contact_blocks e histórico CLI ausentes. Portanto código 0.5.8 publicado não comprova backend Community. Cotas agregadas e restauração hospedada pendentes.
Base Git reconstruída de origin/main local 6d248a2 + diff completo com o GitHub e verificação de blobs, árvore b474fd3490b8. npm indisponível por DNS, dependências locais já instaladas em cópia isolada, Node 26.15.1. Typecheck e 41 passos PGlite (22 migrações, preflight, 18 testes) passaram. Não equivale a npm ci Node 24.

## Execução 02 — base QA (29/12/2026)
- Checkout verificado 585ea36f4d21; Node 24.24.0. npm ci aprovado (1345 pacotes); scanner 293 arquivos, npm audit 0 vulnerabilidades, typecheck, lint, Node 169/169, Jest Android 43/43 (13 suítes), Jest iOS 43/43 (13 suítes), PGlite 41 passos aprovados; build:web e check-release (0.5.8-rc.1 / 585ea36f4d21, 52 entradas de cache) aprovados.
- Pacote isolado qa/browser (Playwright 1.66.1, Lighthouse CI 0.18.0, lockfile e npm audit: 0 vulnerabilidades). Download oficial do Chromium bloqueado por proxy (HTTP 403); execução local com Chromium 158.0.8127.0 via pacote temporário @sparticuz/chromium@158.0.1, não incluído no projeto. CI usa o Chromium oficial gerenciado pelo Playwright.
- Playwright inicial 6/6 (desktop e mobile emulado): páginas legais, manifesto, build, negativo 404, criar/duplicar ficha, persistência offline/reconexão, partições locais independentes, dias protegidos e agenda. Revisão independente solicitou bloqueio de rede em ambos os contexts, metatag exata, persistência do descanso, registro e histórico; essas verificações foram integradas ao smoke e a segunda rodada passou 6/6 em 32,7 s. Sem usuários reais.
- Lighthouse CI local, 1 coleta por página no Chrome acima: privacidade 100/100/100/82 (performance/acessibilidade/boas práticas/SEO; 6.734 bytes); termos 100/100/100/82 (4.407 bytes). Gates iniciais ≥90/90/90/80 e ≤100 KB por página; ampliar às novas páginas no 03. Relatórios locais, sem upload externo.
- Workflow browser-qa.yml PR/manual, artefatos privados de QA com retenção de 3 dias, timeout 15 min, sem URLs/chaves do Supabase, sem deploy. Subagente QA revisou e confirmou escopo/lacunas.
- Não realizados: Auth/PostgREST/Mailpit real (Docker e CLI indisponíveis nesta sessão), browser Auth e Social com dois usuários autenticados, nova build SW, WebKit e equipamento físico. Os scripts auth.local/community.local já cobrem cenários reais em instância local; executar em 05/06. Não confundir os contextos de navegador isolados com contas Auth. Maestro/Storybook avaliados e adiados com justificativa em qa/browser/README.md. R76 continua parcial até testes dependentes e gate final.

## Execução 03 — institucional (29/12/2026)
- CI 02 no remoto 5621bdf: [browser QA 52462779018](https://github.com/Rickk-mpeg/Kynex/actions/runs/52462779018) e [web 52462778895](https://github.com/Rickk-mpeg/Kynex/actions/runs/52462778895), ambos sucesso. PR #18 draft; não implica publicação.
- 03: Node 169/169, Jest 43/43, typecheck/lint e export web/check-release aprovados; 59 entradas de cache incluindo cinco páginas públicas, assets, robots e sitemap. Playwright 8/8 (desktop/mobile emulação, 35 s), incluindo navegação pública, SEO, lista exata no sitemap, status de resposta e falha 503, sem credenciais. Nenhum teste em usuários reais.
- Lighthouse CI cinco páginas (performance/acessibilidade/boas práticas/SEO, bytes). /apresentacao/ 100/100/100/92, 28.216; /privacidade/ 99/100/100/92, 7.627; /termos/ 100/100/100/92, 5.277; /suporte/ 100/100/100/92, 13.748; /status/ 100/100/100/100, 15.407. Todas dentro dos gates, uma coleta de cada, Chrome 158 local.
- Metatag exata da Search Console ainda no HTML de produção (GET de 29/12/2026); release.json b1c5c2a1ec20, 0.5.8-rc.1. Sem verificação do console Google ou prévias de links por serviços externos. Status mede apenas resposta web; não afirma Auth/Social/SMTP operacional. Preview/publicação e revisão jurídica pendentes.

## Execução 04 — legal (29/12/2026)
- 03 remoto 591221f: [web 52463474032](https://github.com/Rickk-mpeg/Kynex/actions/runs/52463474032) e [browser QA 52463474029](https://github.com/Rickk-mpeg/Kynex/actions/runs/52463474029) verdes.
- 04 build:web/check-release positivos, gate de release `KYNEX_FINAL_RELEASE=1 node scripts/check-release.mjs` rejeita a minuta com mensagem específica (teste negativo aprovado). Playwright 8/8 em 34 s, inclui headings de direitos, proteção de menores e moderação, contato e links. Lighthouse 5/5 dentro dos limites: privacidade 100/100/100/92 (13.475 bytes), termos 100/100/100/92 (7.641 bytes); demais páginas 100/100/100/92, status 100/100/100/100. Chromium 158 local.
- R02/R03 implementados como minuta, não aprovação jurídica; ver PRIVACY_REVIEW.md. Nenhuma operação real de conta, coleta de dados adicionais, alteração Auth ou produção. Publicação bloqueada até revisão humana/documentação de decisões e testes 05/06/10/11/12.

## Execução 05.1 — conta e exportação (29/12/2026)
- 04 remoto 5f8bf58: [web 52464197597](https://github.com/Rickk-mpeg/Kynex/actions/runs/52464197597) e [browser QA 52464197668](https://github.com/Rickk-mpeg/Kynex/actions/runs/52464197668) verdes.
- Node **172/172**, incluindo token verificado, wrong owner, sessão ausente, falha do servidor; Jest Android e iOS **45/45** cada (14 suítes) com confirmação/disabled do controle de sessões. Typecheck e lint verdes. Auth.local, dois clientes sintéticos do mesmo UUID, atualização de perfil e falha de refresh após revogação, preparados, **não executados** sem CLI/Docker. Não houve chamada de revogação real.
- SQL: agente GPT-6.3 Astra High implementou em worktree isolada e executou PGlite **43/43** (23 migrations, preflight, 19 testes); integração central reexecutou 43/43. Novo test-account-export.sql verifica ACL anon/authenticated, titular incorreto/nulo, grupos autorizados, bloqueio/saída, conteúdos próprios, imagem, exclusões e ausência de evidência/dados alheios. Agente confirmou equivalência do JSON legado e rollback transacional local. Não aplicado no banco hospedado; testar advisors e Auth/PostgREST antes do deploy.
- Build/web/check-release e Playwright **8/8** (34 s), LHCI 5/5 dentro dos gates; smoke usa somente perfil local, não comprova Auth. Nenhum dado real, segredo, novo serviço ou cobrança. Gate de revisão legal mantido.
- Limitações R09–R16 em AUTH_REVIEW.md. As duas sessões reais, recuperação, Google, mudança de e-mail, direitos de exclusão e volume/export ainda são pendências; não confundir delegação em DB descartável com produção.
