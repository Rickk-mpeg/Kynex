# Personal — offline planning in 0.3.2 and 0.4

The [0.4 PWA](PWA_0.4.md) reuses the local Personal module and exercise catalog. Its workout data stays in browser storage; Social does not receive training preferences, restrictions or generated plans. AI and remote recommendations remain deferred.

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

The tab and profile shortcut open the same local, owner-scoped training preferences. Account creation stays independent. Incomplete profiles can be saved. Generation requires a primary objective, experience, at least one distinct weekday, a duration of 10–300 minutes and equipment. The day count follows the selected weekdays. Optional fields include secondary objectives, full-body preference, priorities, favorites, exclusions, categories, blocked movements and review notes.

## Data and safety

`src/personal/metadata.ts` enriches the 29 existing Strength catalog IDs with equipment combinations, movement, difficulty, category, variations and objective compatibility. The catalog keeps names and instructions. The muscle map and generator reuse the existing anatomy assignments. Unknown custom exercises remain available for manual review. Automatic selection excludes them.

Avoided IDs and blocked movements take precedence over favorites. Notes require explicit review before generating. Text remains local and is never interpreted as a diagnosis. Users must identify the affected exercises and movements with appropriate guidance. The review checkbox cannot establish medical suitability. No injury-specific rehabilitation, intensity, load, repetition target or treatment is inferred. No AI, network service or training-data synchronization is involved.

## Deterministic selection

1. Validate the profile and sort chosen weekdays starting Monday. Full-body preference, one or two days, or three beginner days select Corpo inteiro. Three non-beginner days or at least five non-beginner days select Empurrar / Puxar / Pernas. Other combinations select Superior / Inferior. The user can regenerate a preview with a different split.
2. Rotate the corresponding muscle groups. Full-body selection tries upper and lower groups first. Require verified metadata, compatible experience and all required equipment unless the user selects a full gym. Apply exclusions before scoring.
3. Score priority +18, favorite +12, preferred category +6, primary objective match +5, each compatible secondary match +2, prior confirmed use +3, each prior use this week −9 and repeated primary group within the session −40. Equal scores use the stable exercise ID. Strength favors multi-joint movements, hypertrophy isolation, conditioning bodyweight, muscular endurance lower complexity, and maintenance familiar exercises. These are organizational preferences. They do not predict training outcomes.
4. Stop before exceeding available minutes or the exercise cap. Estimate 90 seconds of initial setup, 120 seconds per transition, 75 seconds per multi-joint set or 60 otherwise, explicit timed targets where present, and configured rests between sets. Three sets are used only for estimates when blank. Planned values are editable. Explain selection and surface gaps. Empty sessions must be resolved before saving. The generator never relaxes a restriction to fill a slot.

## Review and persistence

The preview reuses the Strength editor and library. Change split, name, weekday, exercise order, exercises, rest and planned targets before committing. Analysis flags duplicates, missing coverage, compatibility and estimated time, and suggests eligible alternatives where possible. A standalone template can become a new plan without changing its original. Existing plan edits append template and plan versions. Saving preferences never regenerates a saved plan.

Activation schedules four occurrences per selected weekday from today. The local daily refresh renews this rolling window. Editing an active plan refreshes these future occurrences. Deactivation removes its upcoming occurrences. Exclusive selection also disables other active plans. Ordinary activation allows parallel plans. Duplicates receive fresh IDs and start inactive. Calendar and Home open the scheduled template revision in preview. Only the explicit start action begins a session. Completed workouts keep the plan and exercise snapshot. The existing ledger and map consume actual work. Generating or saving a plan earns no XP.

## Stabilization details

The preview explains split selection, the time budget, category matches and matching objectives. Secondary objectives contribute once in canonical order, even if older input repeats a value. A free-set estimate uses at least the configured minimum. A plan can remain incomplete for review when there are too few days or compatible options. Unknown equipment alone cannot validate a profile. A replacement clears exercise-specific targets only after confirmation.

Active plan edits ask for confirmation before refreshing future events. An event referenced by an active or historical workout keeps the revision used at start. Deleting a scheduled occurrence records an owner-scoped exception for its exact plan, template and date. Rebuilding that plan respects the exception. Use Personal to edit recurring workouts. Agenda retains rest annotations. An automatic schedule change preserves a custom occurrence image for reactivation on the same date.
