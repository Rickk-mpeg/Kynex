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

## Fluxos e limites verificados em ffc41b33
- app/_layout.tsx inicia sessão e monta a pilha conforme perfil e recuperação. Sem perfil ou durante recuperação abre conta. Com perfil abre (tabs) e rotas protegidas, remontadas por titular. A raiz permanece instalável. Convite por fragmento e retorno PKCE em /conta/ não entram no cache como URLs privadas.
- Início → perfil (conta, aparência, dados, permissões), progressão, ofensiva → amigos, loja e notificações. Atividades → biblioteca/editor → sessão em curso → resumo e histórico. Agenda → atividade. Personal → ficha. Social web → amigos, mensagens, grupos e eventos. Nativo usa alternativa sem sessão Social web. Erros de rota passam por ui/RouteError.
- Camada visual usa Screen, Card, Body, Button, Field e ThemePicker de ui/kit.tsx, cores em colors.ts, geometria em tokens.ts e layout.ts. Manter nomes acessíveis, foco, dias protegidos e estados vazio, local, offline, ocupado e erro. Componentes recebem dados e ações, regras testáveis ficam em módulos sem React.
- SQLite v7 mantém profile_cache e registros de força por proprietário, tipo, id e revisão. openLocal.web reserva Web Lock, salva SQL.js em IndexedDB e implementa Alert por dialog. cloudSession controla geração da sessão e retentativas, cloud.ts usa troca por cursor, fila e conflitos. Sem exclusão de snapshots, sem alterar schema local nesta etapa.
- O inventário abaixo cobre arquivos de telas e componentes TSX e funções exportadas em apps/mobile no início da implementação.

- `app/(tabs)/_layout.tsx` — Navigation

- `app/(tabs)/agenda.tsx` — Agenda

- `app/(tabs)/atividades.tsx` — Activities

- `app/(tabs)/index.tsx` — Home

- `app/(tabs)/personal.tsx` — Personal

- `app/(tabs)/social.tsx` — Social

- `app/(tabs)/social.web.tsx` — Social

- `app/_layout.tsx` — Layout

- `app/conta.tsx` — AccountScreen

- `app/loja.tsx` — Store

- `app/notificacoes.tsx` — Notifications

- `app/ofensiva-amigos.tsx` — StreakFriends

- `app/ofensiva.tsx` — Streak

- `app/perfil.tsx` — Profile

- `app/progressao.tsx` — Progress

- `app/recuperacao.tsx` — Journal

- `src/activity/ArchivePanel.tsx` — Archive

- `src/activity/Recorder.tsx` — SavedTrack, Recorder

- `src/activity/Route.tsx` — Route

- `src/features/AccountAvatar.tsx` — AccountAvatar, GooglePhotoOffer

- `src/features/AccountAvatar.web.tsx` — GooglePhotoOffer, AccountAvatar

- `src/features/AccountTools.tsx` — AccountTools

- `src/features/DataTools.tsx` — DataTools

- `src/features/Legal.tsx` — Legal

- `src/features/Permissions.tsx` — PermissionSettings, PermissionOnboarding

- `src/journey/BodyMap.tsx` — BodyMap

- `src/journey/BodyPicker.tsx` — BodyPicker

- `src/journey/FemaleBody.tsx` — FemaleBody

- `src/journey/Figure.tsx` — Figure

- `src/journey/MaleBody.tsx` — MaleBody

- `src/journey/StreakCard.tsx` — Fire, StreakCard, Goal, SyncNote, Ignition

- `src/journey/StreakSetup.tsx` — StreakSetup, Reminder

- `src/journey/StreakTimeline.tsx` — StreakTimeline

- `src/personal/Dashboard.tsx` — Dashboard

- `src/personal/ProfileEditor.tsx` — ProfileEditor

- `src/photos/WorkoutPhoto.tsx` — WorkoutPhoto

- `src/social/Challenge.tsx` — Challenge

- `src/social/Challenge.web.tsx` — Challenge

- `src/social/Community.web.tsx` — Pixels, Avatar, SendImage, Photo, Search, Feed

- `src/social/Connect.web.tsx` — Connect

- `src/social/Friends.tsx` — Friends, DuoManager

- `src/social/Friends.web.tsx` — Friends, DuoManager

- `src/social/FriendsFeed.web.tsx` — FriendsFeed

- `src/social/GroupEvents.web.tsx` — GroupEvents

- `src/social/Groups.web.tsx` — Groups

- `src/social/GroupStream.web.tsx` — GroupStream

- `src/strength/Editor.tsx` — Counter, Editor

- `src/strength/ExerciseInfo.tsx` — ExerciseInfo

- `src/strength/History.tsx` — Summary, LegacyPhotos, History

- `src/strength/Library.tsx` — Library

- `src/strength/parts.tsx` — Choice, Choices, Actions, Expand

- `src/strength/Session.tsx` — clock, Preview, Timer, Session

- `src/ui/kit.tsx` — useColors, row, Title, Body, Card, Button, Field, Wordmark, Screen, ThemePicker, Empty

- `src/ui/RouteError.tsx` — RouteError

## 30/12 — contratos da candidata

Configurações protegidas, suporte por e-mail com diagnóstico opcional, feature flag e painel de metadados de denúncia sob allowlist privada. session_summary retorna apenas data e marcador da sessão atual. strength/transfer.ts e ShareFicha validam cópia independente sem notas/histórico. Novas migrações Social 090000–093000, suporte 100000 e sessões 101000. A flag de gamificação pertence ao titular e entra na cópia privada. Handoff em ../../REDESIGN_HANDOFF_0.6.md.
