# Arquitetura — inventário inicial, a aprofundar no 01

Base b1c5c2a1ec20cec77579b6598ac66d450cb11fce; 298 entradas na árvore (inclui diretórios). npm workspaces, Node 24, Expo SDK 58 e Expo Router, TypeScript, RN/web. Frontend app/(tabs) (início, atividades, agenda, personal, social) e app/conta, perfil, loja, recuperação, progressão, ofensiva, ofensiva-amigos, notificações; app/_layout e +native-intent. Identidade/tema: src/features/session.ts, cloudSession.ts, src/ui/colors.ts, kit.tsx, layout.ts. Não afirmar telas plenamente funcionais por existência.

| Domínio | Pontos de entrada existentes |
|---|---|
| Local/cloud | src/data/openLocal(.web).ts, local.ts, sqlSnapshot.ts, migrationV5/V6.ts, cloud.ts, backupValidation.ts, account.ts, profile.ts, remote.ts |
| Treino | src/strength/Editor, Session, History, Library, catalog.ts, media.json, restTimer.ts |
| GPS/fotos | src/activity/Recorder, archive.ts, repository.ts, src/photos/storage(.web).ts |
| Ofensiva | src/journey/streak.ts, streakCalendar.ts, streakGoals.ts, preferences.ts, StreakSetup/Timeline, src/social/duos.ts |
| Social | src/social/communityApi.ts, client.web.ts, Groups/GroupEvents/GroupStream/FriendsFeed.web.tsx, socialDraft.ts |
| PWA/CI | scripts/web.mjs, offline.js, check-release.mjs; wrangler.jsonc; .github/workflows/kynex.yml |
| Banco | supabase/migrations, scripts/community-preflight.sql, test-db.mjs e scripts/test-*.sql |

Produção main → Cloudflare build:web → wrangler deploy; não modificar esta cadeia na preparação. Local-first: SQLite nativo, SQL.js e IndexedDB web, Web Locks; Supabase Auth UUID canônico, acesso Social por amizade/grupo, consentimento de mídia. Confirmar schema real, RLS, migrations e limites antes de editar. Documentos [arquitetura histórica](../../ARCHITECTURE.md), [banco](../../DATABASE_SCHEMA.md), [QA Community](../../COMMUNITY_QA_0.5.8.md) e [fluxos](../../USER_FLOWS.md) são evidências de época e não inventário final. Módulo 01 atualizar com contratos, ownership, fluxos, componentes, design tokens, dependências, estados, navegação e riscos. Módulo 12 produzir handoff para 0.6 oficial.
