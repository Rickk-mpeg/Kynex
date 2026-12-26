# KYNEX 0.3.2 — engineering and QA report

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

**Release decision — NOT APPROVED** · 2026-12-23

This candidate builds on Journey commit `b2f99eb`. It is isolated from the original branch. The [test record and Android checklist](QA_0.3.2.md) separate automated evidence from the remaining device checks. Paths below refer to `apps/mobile` unless specified otherwise.

## Optimization follow-up

The [optimization record](QA_0.3.2.md#optimization-verification-against-5021ff2) lists risks, the reproducible benchmark, focused checks and release blockers. This follow-up preserves SQLite v5, existing user data, Portuguese labels and package versions.

- Personal uses stable per-profile scoring, a single plan query and focus-aware refreshes in `src/personal/generator.ts`, `repository.ts` and `Dashboard.tsx`.
- Strength reuses the saved active session, separates clock repainting from form updates and defers exercise alternatives in `app/(tabs)/atividades.tsx`, `src/strength/model.ts`, `Session.tsx`, `Library.tsx` and `catalog.ts`. The shared search helper lives in `src/normalize.ts`.
- Home, Agenda and Progress reuse grouped days, event matching and owner updates in `app/(tabs)/index.tsx`, `agenda.tsx`, `app/progressao.tsx` and `src/journey/{dates,muscles,rewards,streak,useJourney}.ts`.
- The baseline at `5021ff2` passed 123 automated tests. The optimized candidate passed 125. Android hardware, native build and Supabase integration gates remain open.

## A. Implementation summary

| Area | Changes | Main files |
|---|---|---|
| Foundation | Preserve account onboarding, demo isolation, existing navigation and themes. Add training profile access, responsive layout helpers and a route retry screen | app/_layout.tsx, app/perfil.tsx, src/features/session.ts, src/ui |
| Storage | Transactional [SQLite v5 upgrade](DATABASE_SCHEMA.md#android-v5--local-upgrade), owner-scoped tables, change subscriptions and legacy readers | src/data/local.ts, migrationV5.ts, trainingChanges.ts |
| Strength | Explicit start, optional records, rest controls, shared summaries and plan snapshots | app/(tabs)/atividades.tsx, src/strength |
| Images | Shared system picker, private file normalization, version-independent references and copy isolation | src/photos, app/(tabs)/agenda.tsx, src/strength/History.tsx |
| Journey | Shared daily state, goal selection, completion celebration, protected dates and milestone history | src/journey, app/ofensiva.tsx, app/progressao.tsx, Home and Agenda tabs |
| Personal | Optional persistent preferences, local rules, previews, analysis, plan versions and scheduling | app/(tabs)/personal.tsx, src/personal |
| Compatibility | Align Expo SDK 58 patches. Declare expo-file-system and expo-image-manipulator directly for import and private storage. Retain existing audio, notifications, SQLite and navigation | package.json and root package-lock.json |

The five bottom tabs remain. New UI text is Brazilian Portuguese. No new server, remote training API, AI, billing, GPS, social sharing or state library was added. The existing Foundation authentication integration is unchanged in scope. Training and image data stay on the device.

### Stabilization changes after the candidate review

| Failure mode | Change and evidence |
|---|---|
| A stalled permission read could occupy the observer beyond the deadline. A stale legacy deadline could disagree with the UI. | Use one deadline helper, bound preflight checks and guard asynchronous ownership. Jest covers timeout, late completion, pause during lookup and missing legacy timestamps. |
| Unlinking a deleted event or draft could leave a private photo behind. A crash during copying could leave an untracked file. | Reserve the asset before copying, fence active writes, detach links atomically and retry cleanup. SQLite tests cover copies, rollback, owner isolation and interrupted staging. |
| Unchecked sets or invalid repetition strings could corrupt totals. | Reuse confirmed logs and strict repetition parsing in Session, History and progress. Unit tests cover malformed and incomplete totals. |
| Agenda cached calendar data separately from its flame. A reconnected streak could leave an achieved goal open. | Use one Journey snapshot and reconcile restored continuity. Router and SQLite tests verify cross-tab refresh, protection and goal selection. |
| Saving a plan could rewrite the scheduled version in use or recreate a removed occurrence. | Pin linked sessions, retain explicit exceptions, confirm changes and keep independent custom photo links. Tests exercise active plans, edits, omission and reactivation. |
| Estimation overlooked higher set minima and explanations omitted scoring criteria. | Respect minima, validate equipment and explain the split, time budget and objective matches. Tests cover deterministic scoring and exclusions. |

## B. Bug fixes

### Rest remained at zero and alerts could disappear

- **Evidence.** Strength already used an absolute deadline. The editor initialized rest as an empty string. Numeric conversion turned that into zero, leaving confirmed sets with no deadline or completion event. Native scheduling and foreground alert ownership could also diverge on errors or interruption. Actual hardware suppression was not reproduced.
- **Change.** In `src/strength/restTimer.ts`, `model.ts`, `Session.tsx`, `Editor.tsx` and `restAlerts.ts`, blank means 60 seconds and explicit zero disables automatic rest. Manual start, separate rest pause/resume, ±15 seconds and skip operate on persisted start, duration, paused remainder, status and identity. Workout pause, undo, discard or finish invalidate the old rest. Completed entries retain closure metadata.
- **Delivery.** UI refreshes read timestamps. A root observer schedules a deadline and reconciles on foreground. A stable notification ID and persisted claim separate native ownership from foreground vibration and local sound. Missing native requests can be repaired before expiry. Failed scheduling can return to foreground after cancellation. A due cue is visible in the timer. A claim is at most once. An interruption between claiming and issuing a hardware request can suppress feedback. Android settings, DND, power limits and hardware govern delivery.
- **Validation.** Node timer and repository tests, SQLite recovery, mocked native scheduling, foreground/background simulation, replay prevention, denied permission, audio failure and router interactions passed. See the physical test matrix for outstanding checks.

### Photo selection sometimes failed

- **Evidence.** Agenda expected picker base64, imposed a 1,500,000-character limit and stored inline JPEG data. A broad catch hid the failing stage. The explicit size check had its own message. The reported generic message alone cannot identify a specific provider, format or workout type.
- **Change.** `src/photos/WorkoutPhoto.tsx`, `storage.ts` and `repository.ts` serve templates, copies, free and completed workouts, Agenda and history. System selection uses temporary access with optional square crop. Native decode and JPEG re-encoding use quality 0.8 and a 1440-pixel longest side limit. A 4 MiB preflight check complements low-space handling. The importer verifies a private UUID file before committing a separate link. Replacing a copy cannot rewrite its source. The legacy data URI remains readable until explicit replacement or removal. Errors distinguish access, decoding, storage and write stages without logging images, paths or owner data.
- **Validation.** Mocked format, URI, permission, storage and transaction tests passed. SQLite copy isolation and file-backed reference tests passed. Native codecs, provider grants and actual image durability remain unverified on Android.

### Set summaries and completion status disagreed

- **Evidence.** Independent summaries repeated a per-set fallback. Active text could describe missing planned reps despite actual recorded reps. Earlier validity logic could credit a session with unfinished exercises.
- **Change.** `src/strength/formatSets.ts` groups adjacent matching confirmed logs, uses Brazilian decimal formatting and never fills missing reps from a plan. General load applies only without set-specific loads. `Session.tsx`, `History.tsx` and Agenda share it. `src/journey/rewards.ts` applies the same completion predicate to new activity credit and flame registration. Partial history and recorded muscle activity remain available. Existing XP balances are preserved.
- **Validation.** Expected summaries, zero sets, mixed and invalid data, threshold behavior, partial workouts, duplicate taps and optional load/reps passed automated checks.

## C. Personal Trainer

[Personal rules and data flow](PERSONAL.md) document every filter, score, tie-break and timing estimate. Profile fields include objectives, level, weekdays, minutes, equipment, priority groups, preferences and exclusions. The engine enriches 29 existing exercises, filters incompatible choices and explains its recommendations. History is used for familiarity. Free text stays private and requires review. Explicit exclusions control automatic generation.

Drafts reuse the existing exercise editor and allow split, schedule, name, exercise and planned-target changes. A saved revision updates future plan events. Copies start inactive. Users can activate several plans or select one exclusively. Existing templates can be analyzed and copied without overwriting them. The common executor captures identity and revision for history. Neither generation nor opening a preview starts a workout or grants XP.

## D. Streak system

[Daily rules and interpolation](STREAKS.md) describe the single SQLite source used by Home, Agenda and progression. Only finished Strength sessions meeting the minimum for every exercise qualify. One local day can light the flame once. Rest, prior shields, weekends and one-day freezes preserve continuity without adding activity. The balance starts at two, replenishes on eligible weekly review and caps at three.

The initial choices are 7, 14 and 21. At 7 the progression offers 14, 30 and 60. At 30 it offers 60, 90 and 120. Selections, previous goals, milestones, activity dates and freeze debits persist separately. Local dates survive timezone changes. Yellow, red, purple and stepped gold use deterministic RGB interpolation. The first completion includes an optional reduced-motion-aware animation, progress and remaining days. The AMIGOS tab is reserved.

## E. Testing results

The [QA record](QA_0.3.2.md) includes every command, category, failure and unexecuted check. **125 tests passed** across 101 Node checks and 24 Jest tests. The reviewed candidate at `14eb773` had 110 passing tests before this stabilization pass. Strict TypeScript, ESLint, Expo compatibility, Android prebuild and Hermes export passed. Gradle stopped at the unaccepted Android SDK Platform 37.0 license after 28 tasks. No APK was built. Authentication integration was blocked before login. Device checks have no result.

## F. Remaining issues

| Priority | Assessment |
|---|---|
| Critical release gates | No physical Android validation of the two reported failures or an in-place installed upgrade. Debug assembly requires an Android build environment with licensed SDK Platform 37.0. |
| High | Test alerts through lock, battery restrictions and real DND settings. Verify codec support, storage pressure and image retention. Run local authentication and database policies. |
| Medium | Inspect TalkBack, large fonts, narrow screens and tablets. A crash after claiming feedback can suppress a signal. Previously orphaned files outside the managed asset index and retained custom occurrence images may still occupy space. |
| Low | Existing npm environment and Node module detection warnings. Historical records without an original zone cannot establish the user's former timezone. |
| Future improvements | Add device automation for upgrade and picker cases and a user-visible review for retained occurrence photos. Keep Social and later roadmap phases separate. |

## G. Release assessment

**NOT APPROVED.** The source candidate is ready for review and further Android validation. No signed release, deployment or merge is authorized by this report. Require documented results for the open gates and reassess any failures before promotion.
