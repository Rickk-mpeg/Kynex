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
