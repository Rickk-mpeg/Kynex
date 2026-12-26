# KYNEX 0.3.2 • Integration and verification

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

24 December 2026 • Private Android candidate based on c4938df. This revision supersedes the earlier schema 5 reports. It keeps the five tabs and the local React Native, Expo Router and SQLite architecture. No new dependency, external service, AI, social access, GPS, publishing or 0.4 work.

## Changes by phase

Paths below are relative to apps/mobile. The Git commit lists the full file changes. Each phase uses the same database. Only phase 5 introduces a schema upgrade, which also creates the tables needed for phases 6 and 7.

| Phase | What inspection found and what changed | Files and validation | Assessment and next check |
|---|---|---|---|
| 1 • Usability | The shape preference persisted but most colored paths looked identical. The profile preview and maps now apply different shapes. An empty array passed the previous entry checks. A shared validator checks drafts and saves, rejects duplicate IDs and inverted numeric ranges, and keeps optional fields. Plus and details are separate targets. Workout navigation preserves the live record when changing tabs or opening a schedule. | src/journey/{Figure,BodyPicker,BodyMap}, src/strength/{Editor,model,parts,Library}, app/(tabs)/atividades. Demo, navigation, strength and master tests. | APPROVED WITH RESERVATIONS. Verify physical touch sizes, Back, screen reader and visual differences. |
| 2 • Personal | A small exercise cap could leave long sessions half empty. Generation fits compatible choices to the saved duration, including setup, complexity, rest between sets and transitions. The preview explains shortfalls. User-editable presets and optional historical references never force progression. Home promotes Personal until a nonempty template exists. | src/personal/{Dashboard,ProfileEditor,generator,profile,repository}, src/strength/{modality,ExerciseInfo,Session,History,formatSets}, app/(tabs)/index. Personal, Personal flow and master tests. | APPROVED WITH RESERVATIONS. Duration remains an estimate. The filtered catalog can yield fewer exercises than needed. |
| 3 • Library | Muscle selection previously lacked a direct connection to the activity flow. Front, back and text controls filter the existing primary and secondary relationships. Equipment, modality, variations and safety notes use the same catalog. A standalone activity opens a preview and uses the existing session engine with a standalone marker. | src/strength/{Library,ExerciseInfo,model,Session}, src/journey/Figure, app/(tabs)/atividades. Master flow and timed activity tests. | APPROVED WITH RESERVATIONS. Check SVG hit areas on physical screens. |
| 4 • Agenda | Manual workout scheduling competed with Personal and the old four-week window could run out. Active plans now renew four upcoming occurrences per weekday on daily refresh. IDs, omitted dates, pinned revisions and historic events are preserved. The disabled entry includes the empty message. Rest annotations remain. | app/(tabs)/agenda, src/personal/repository, src/journey/{model,useJourney}. Schedule, rollover, omission, plan revision and navigation tests. | APPROVED WITH RESERVATIONS. Generation is local and resumes on open. No OS calendar sync. |
| 5 • Photos and recovery | Plan-level images and occurrence copies could imply shared ownership. New photo actions target a session. Camera and gallery use native editing, preview, confirmation and local JPEG conversion. The original gallery option remains. Old linked template images are readable in history. The private journal records limitations, symptoms, guidance and changes with optional links to an exercise and session. | app.json, app/{perfil,recuperacao,_layout}, src/photos/{storage,WorkoutPhoto}, src/data/{migrationV6,local}, src/strength/History. Photo import mocks, migration, journal navigation and reset tests. | APPROVED WITH RESERVATIONS. Native permissions, crop, codec and low-storage behavior still need a device. Notes do not prescribe treatment or change recommendations. |
| 6 • Continuity | The legacy algorithm skipped protected dates. New weekly settings and owner-scoped closed dates separate continuity from activity totals. The screen, calendar and progression views distinguish protection, freeze, blocker, loss and completed activity. | app/{ofensiva,progressao}, app/(tabs)/{agenda,index}, src/journey/{continuity,streak,StreakCard,useJourney}. Tests cover rollover, weekdays, weekends, duplicate processing, milestones, interruption and the monthly boundary. | APPROVED WITH RESERVATIONS. Verify device timezone changes and app suspension. |
| 7 • XP and store | The 100 XP signup credit crossed the first threshold immediately. New accounts release that credit once at the first qualifying workout. No existing lifetime credit is removed. A separate ledger records activity credits, purchases, use and reversals. | app/{loja,perfil}, src/data/local, src/journey/{wallet,rewards,streak,continuity}. Tests cover ownership, caps, rollback, duplicates, first level and account isolation. | APPROVED WITH RESERVATIONS. Review purchase confirmation on Android. |
| 8 • Integration | Reused session, profile, date, catalog, summary and reward rules across the new screens. Deferred load lookups to expanded rows. Avoided reloading history after each series. Kept the previous navigation and timer regression checks. | tests/{master,masterFlow,demo,foundation,navigation,personal,personalFlow,photoImport,release,rewards,strength} and unchanged suites. | REJECTED for distribution until native validation passes. Remain on 0.3.2. |

## Data and policy

The version 6 transaction adds recovery_notes, weekly_rules, continuity_days, wallet_entries and store_items. Earlier migrations run only when needed. Existing activity, template, goal, photo and XP data is retained. New fields for modality, duration and standalone sessions are optional in old snapshots. Only synthetic databases were upgraded during verification. Do not open an upgraded database with an older client. Back up a representative test installation before an upgrade rehearsal.

Open the flame to pick the goal and save zero to two protected weekdays. Saturday and Sunday are fixed. First setup is effective today. Changes are allowed 30 days after the previous save and apply tomorrow. Existing legacy credits are kept separate. Existing users stay on the previous algorithm until they save weekly settings. A protected day extends an existing streak without creating an activity. A valid workout on any day counts once and ends a freeze.

The first eligible missed active date opens one monthly freeze. It covers three missed active dates at most, even across a weekend or month boundary. The start month owns the grant. Regular protected days consume nothing. No unused grants accumulate. A further eligible missed date can consume one previously purchased blocker, then an unprotected miss ends the streak. A late purchase cannot restore it. Closing dates writes the protection and inventory changes together. The local calendar uses completion dates, immutable historical keys and local noon for date arithmetic.

Only the first qualifying strength activity per local date creates a spendable credit of 10 XP, equivalent to 25% of the base daily workout award. A blocker costs 100 XP, or ten such days. The permanent profile title costs 50 XP. Signup, extra sessions, rest and review bonuses cannot accelerate purchases. Lifetime XP and the level formula are unchanged by purchases. At most three purchased blockers can be held. Permanent items use a unique ownership constraint. The reversal operation only accepts an unused, owned item. The release includes a profile title and supports other cosmetic categories in the model. No paid features.

The journal stays in the existing local database. It does not upload health information, diagnose conditions, parse free text or change exercise intensity. The photo workflow uses private app storage and log messages contain only failure stages. Android backup remains disabled. No new cloud table, credentials or synchronization path. A local database alone cannot prevent tampering by a person who controls the device.

## Verification

Node 24.24.0, Linux. Final automated results for the 100 XP blocker configuration.

| Check | Outcome |
|---|---|
| npm test from apps/mobile | PASS. 116 Node tests and 26 Jest tests in seven suites. No skipped tests. SQLite used synthetic records. |
| npm run typecheck, npm run lint, tsc --noEmit --noUnusedLocals --noUnusedParameters | PASS. No TypeScript errors or ESLint findings in the final run. |
| npm ls --all and offline Expo install --check | PASS locally. Expo warns that offline validation has limited coverage. |
| Expo export for Android | PASS. One 6.1 MB Hermes bundle. |
| Expo prebuild for Android without installation | PASS. Generated native project is ignored by Git. |
| Offline Gradle :app:assembleDebug | BLOCKED. Gradle could not resolve android-37.0 in the supplied SDK. No installable APK was produced. |
| Physical Android and Expo Go | NOT EXECUTED. ADB reported no attached device. |
| Supabase live auth, HTTP and RLS | NOT EXECUTED for this candidate. Local auth fixtures and UI mocks are separate. The local Supabase key and running stack are unavailable. |

During development a focus callback that captured changing session objects caused repeated reads. Using the stable repository fixed that regression. A test initially expected an idle Wednesday after a loss. That Wednesday was a configured protected day. The revised check requires both the protected marker and a zero count so it cannot revive the streak. Integration tests verify a denied purchase at 90, a successful one at 100, the inventory cap even with available funds, and atomic rollback on a simulated calendar write failure.

## Release decision

**REJECTED for distribution.** The candidate can proceed to controlled Android validation. No migration was run against a real account. The next step remains 0.3.2.

1. Resolve the Android SDK target in a licensed environment, assemble and install. Test the upgrade from a populated schema 5 fixture, then restart offline.
2. Check smaller screens, large type, TalkBack, manual workout start, system Back, timer notifications, lock and unlock, silent audio and device vibration. A simulated alert is insufficient.
3. Exercise gallery and camera permissions, cancel and confirm cropping, test two different photos on the same date, and repeat after force-stop. Check supported image formats and actual low storage.
4. Verify purchases and date changes using disposable fixtures. Check account isolation, logout and deletion. Run local auth and RLS validation before promotion.
