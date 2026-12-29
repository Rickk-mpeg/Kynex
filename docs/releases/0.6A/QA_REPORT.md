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
