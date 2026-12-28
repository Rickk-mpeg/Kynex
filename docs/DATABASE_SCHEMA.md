> Atualização 0.5.7: o banco remoto usa public.profiles, activity_archive e social_signal; as 12 tabelas privadas em kynex_private usam RLS. Migrações históricas foram executadas no editor SQL, sem histórico CLI. Não usar db push ou reset sem reconciliação. As migrações de foto de conta, ofensiva e consentimento de mídia estão em supabase/migrations/20261227234*, 20261227235*; a nova assinatura cloud_exchange recebe include_photos e include_routes. O SQLite local mantém esquema versionado, dados por dono, cloud_import e cloud_meta/base/queue/conflicts. Ver [relatório](STABILIZATION_0.5.7.md). O texto abaixo descreve os modelos anteriores.

> O SQLite local chegou à versão 4. [Journey](JOURNEY.md#032) detalha a migração, o extrato e as preferências. A estrutura abaixo é o modelo de referência para etapas futuras.

> [0.4 web pilot](PWA_0.4.md) supersedes older platform and Social plans. Public PWA, local workouts and optional open Social registration. No APK or workout synchronization in this milestone.

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

> Current Android schema is v5. Earlier definitions below remain migration references. No server migration is required.

# Modelo lógico (proposta, não SQL executado)
PK UUID; timestamps UTC, timezone IANA para calendário; owner_id referencia auth.users; índices owner_id/data, FKs e checks. RLS em todas as tabelas privadas. Catálogo oficial somente leitura. SQLite espelha subconjunto com migrações.
| Tabela | Campos principais / relações |
|---|---|
| profiles | id=auth.uid, display_name, avatar_path, locale, timezone |
| user_preferences | owner_id, theme, units, notifications, voice, privacy |
| user_goals / user_availability / user_equipment | owner_id, tipo, dados estruturados, vigência |
| exercises | id, owner_id nullable para oficial, name_pt, equipment, instructions, source |
| muscle_groups / exercise_muscles | muscle_id, exercise_id, role primary/secondary |
| exercise_media / exercise_alternatives | exercise_id, asset_path, license, attribution; alternative_id, context |
| training_methods | id, owner_id, label, schema_version, protocol_json |
| workout_templates / workout_template_versions | owner_id, name, archived_at; template_id, version, snapshot |
| workout_exercises / set_prescriptions | version_id, exercise_id, position; sets, reps, load, duration, rest, protocol_json |
| activities | owner_id, sport, status, started_at, ended_at, local_date, source, external_id, planned_event_id |
| strength_sessions / strength_exercise_logs / set_logs | activity_id, template_version_id, snapshot; exercise_id, position; reps, load, duration, completed_at, protocol_step |
| gps_tracks / gps_track_points | activity_id; seq, timestamp, lat, lon, accuracy, altitude nullable |
| activity_splits / activity_metrics | activity_id, index, distance_m, elapsed_s, metric, value, unit, source |
| running_plans / running_plan_sessions / running_coach_events | owner_id, approved_plan; plan_id, event_id, steps_json; activity_id, event_type, timestamp |
| calendar_events / recurrence_rules | owner_id, activity_type, start/end, timezone, template_id; recurrence, exceptions |
| rest_days / holidays / gym_closures | date, owner_id or region, source, confirmed |
| activity_photos | activity_id, owner_id, storage_path, caption, is_cover, sort_order |
| xp_transactions / shield_transactions | owner_id, event_key unique, delta, rule_version, created_at |
| streak_days / streaks / user_levels | owner_id, local_date unique, status; derived totals |
| achievements / user_achievements / reward_rules | code, criteria, version; owner_id, achievement_id unique |
| health_records / health_daily_summaries / sleep_records / energy_scores | owner_id, source, external_id, timestamps, metric, value, unit, provenance |
| health_permissions / connected_devices | owner_id, scope, consent_at, revoked_at, device_alias |
| sync_operations / notification_preferences / app_releases / feature_flags / audit_logs | operation_id, entity, revision, status; owner settings; signed release metadata; flags; minimal security events |
IA tables deferred: ai_conversations, ai_messages, ai_memory, ai_proposals, ai_tool_calls, ai_consents. No migrations for them now.
Unique import key owner/source/external_id when present; GPS seq unique per track; one cover per activity; positive duration/distance; latitude/longitude bounds. XP ledger append-only with compensating entries. Avoid storing unnecessary raw health data. Private storage paths scoped by owner. No service role key in mobile.

## Android v5 — local upgrade

The source of truth is `apps/mobile/src/data/local.ts` plus `migrationV5.ts`. SQLite enables foreign keys before migration. A single transaction brings older versions through v4, runs v5 and advances `PRAGMA user_version`. Version 4 skips the older XP conversion. Reopening v5 is a no-op. Newer schemas are rejected. Existing v4 workout history, XP, preferences, catalog, muscle relationships and Journey events stay in place.

| Table | Key beyond owner | Purpose |
|---|---|---|
| training_profiles | none | Editable preferences JSON, separate from account onboarding |
| training_plans | id | Name, activation and current revision |
| training_plan_versions | id, revision | Split for a specific version |
| training_plan_sessions | id, revision, weekday | Exact Strength template ID and revision |
| photo_assets | id | Immutable app-private file path |
| photo_links | target | Owner-scoped reference to one asset |
| streak_days | day | First source session, zone when known, celebration flag |
| streak_goals | target | Selection time and completion date |
| streak_milestones | target | First achievement date and acknowledgement |
| freeze_transactions | id | One debit per protected date or one credit per eligible week |

Active workouts gain timestamp state where a legacy deadline exists. A missing original start time stays unknown and the deadline remains authoritative. Existing confirmed activity dates are inserted once, marked celebrated and never rewarded again by import. Historical dates with no recorded zone keep their stored local day. A pre-v4 record with no day uses the device calendar at upgrade because the original zone cannot be reconstructed. No dates or set details are invented for drafts.

The old photo settings are still readable. New imports use private files under `kynex-photos`. A successful replacement commits a new link before removing the old file when no references remain. A copy owns a separate link. The importer reserves a UUID asset before copying. It verifies the file before atomically switching links. A reservation without a link is eligible for retry after process loss. The collector skips active writes and requires an exact owner directory, UUID filename and no referencing link. It removes the row only after successful idempotent file deletion. The app retries after launch and training changes. It does not scan or purge unknown files.

Explicit event deletion, template deletion and session discard detach their links inside the owner transaction. Finishing a workout keeps its link. Automatic unscheduling retains a customized image under its stable occurrence ID. The existing journey setting key prefix `omitted:` stores deliberate one-date plan exceptions. This revision needs no changes to schema 5 or the server. No old rows are bulk-cleaned.

All training rows belong to an owner. Normal sign-out removes account cache and preserves training. Explicit demo reset clears the demo owner and attempts to remove its managed files. The app does not upload training data. The main recovery boundary is local app storage. Do not uninstall or clear storage to troubleshoot an upgrade.

### Upgrade checks

Use a disposable copy including its associated image directory. Compare counts, owner isolation, active deadline, original history snapshots, photos, preferences, planned events and XP before and after upgrade and a second open. Force a failed conversion and verify transaction rollback. A failed upgrade must stop with original rows intact. Do not open v5 using a v4 client. Restore a matched pre-upgrade copy if recovery is needed.
