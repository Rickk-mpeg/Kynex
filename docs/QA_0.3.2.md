# KYNEX 0.3.2 — validation record

Run on 2026-12-23 in a Linux workspace with Node 24.24.0. The stabilization baseline was the private Personal branch at `14eb773f7db8821e2fa60d109b816179450ea643`. The baseline run passed 92 Node and 18 Jest tests. Use Node 24 and the root lockfile. All exercised accounts and workout records were test fixtures.

## Executed checks

| Check | Result | Evidence and limits |
|---|---|---|
| Root `npm ls --all` | Passed | Dependency tree resolved |
| Mobile `npx expo install --check` | Passed | Dependencies are up to date on SDK 58 after a proxy timeout and successful retry |
| Mobile `npx expo-doctor` | Passed | Final 20/20 |
| Root `npm run typecheck` and `npm run lint` | Passed | Strict TypeScript and ESLint on app, src, tests |
| Root `npm test` | Passed | Node 100 passed, 0 failed, 0 skipped. Jest 23 passed, 6 suites, 0 snapshots |
| Local SQLite unit and integration | Passed | Real Node SQLite including transactions, file close/reopen, owner separation and injected rollback. Android SQLite still needs a device |
| Component and navigation | Passed | Expo Router and React Native testing library use simulated native adapters |
| Root `npm run test:auth` | Blocked | Exited 1 before authentication. Missing public key for a local Supabase instance. No real credentials or hosted project used |
| Local database policy tests | Not executed | No running local Supabase stack or Docker. Server schema was unchanged |
| Mobile `npx expo prebuild --platform android --no-install` | Passed | Generated Android project identifies version 0.3.2. Build products excluded from source |
| Mobile `npx expo export --platform android` | Passed | Hermes bundle 6.1 MB and rest-end.wav 13 KB. This verifies bundling only |
| Android `./gradlew :app:assembleDebug` | Blocked | Gradle 9.4.1 and JDK 17 processed 28 tasks, then failed resolving compileDebugJavaWithJavac because the SDK Platform 37.0 license was unaccepted. No APK produced |
| Connected Android checks | Blocked | ADB device list empty. No KVM device available |
| Screen-size checks | Passed for calculations | 320, 360, 412, 800 and 1280 dp fixtures. On-device overflow, safe areas and font scaling remain open |

npm reported an environment proxy setting warning. Node warned about automatic TypeScript module detection. Neither interrupted the passing suites. No performance or accessibility audit is inferred from lint.

The final export used two Metro workers. Local SDK discovery failed offline, then Gradle encountered network and certificate errors. Using the environment proxy and its trusted certificate bundle in a temporary build directory reached the SDK license check. No terms were accepted. No application or repository trust settings changed.

## Stabilization regressions

The additional eight Node and five Jest tests cover incomplete repetition totals and near-goal rounding, restored continuity, transactional photo removal, interrupted reservations, protected owner paths, calendar omissions, pinned revisions, reactivation with custom images, equipment validation and explanation determinism, stalled permission checks, cancellation while waiting, canonical timer deadlines, picker reservation failure and visible calendar refresh without a tab switch. The UI tests use native mocks. Legacy migrations, rollback and file-backed reopening run against Node SQLite. Schema 5 remains unchanged.

## Automated coverage

- Foundation tests cover theme contrast, onboarding state, account isolation, sign-out, invalid configuration, callback handling, network state, mocked navigation and demo reset.
- Strength and progression cover preview, explicit start, ordering and duplicate taps, optional reps and load, thresholds, additional sets, undo, partial sessions, finish atomicity, history, exercise IDs, load comparisons and primary or secondary muscle activity.
- Release tests cover summary grouping and malformed logs, pause and restart, all fifteen requested color boundaries, goal fixtures, midnight, DST, timezone changes, daily deduplication, manual protection, freeze inventory, weekly credits, migration preservation and rollback.
- Rest alert tests simulate direct completion, failed audio, independent vibration, cancellation, suspension, restored schedules, denied permission, native dispatch ownership and scheduling failure. These assertions prove requested calls and persisted transitions. Hardware delivery remains open.
- Photo tests simulate file and content inputs with JPEG, PNG, WebP and HEIC names, optional crop, denied access, cancellation, expired URI, low disk, invalid output and a failed SQLite commit. Database tests exercise isolated references, copy and replacement, legacy images and reopen. The codec and file adapters are mocked.
- Personal tests exercise 420 combinations of five objectives, three experience levels, seven weekly frequencies and four durations. Each is repeated with reversed weekday input. Additional tests cover equipment, time, preferences, restrictions, analysis, replacements, multiple plan states, duplicate/edit revisions, transaction failure, history, map, calendar, XP and reopening a file database.
- The offline UI scenario creates a training profile, generates and activates a plan, checks preview and scheduled navigation through Home, explicitly starts the workout and manipulates rest. A separate demo flow covers ignition, goal selection, Agenda, streak tabs and progression. Mocked remote calls are checked for absence.

## Required Android validation before release

Use disposable records, a small phone, a larger phone and a tablet. Record device model, OS, build, permission state, locale, font size, observed behavior and reproducible failures. Retain only redacted evidence.

1. Upgrade a populated v4 installation in place. Confirm preferences, history, existing XP, images, calendar dates and an active deadline. Relaunch twice and verify no reward, celebration or alert replay. Check real and demo profile separation.
2. Preview, explicitly start, double-tap a set, pause and resume rest, adjust both ways and skip. Pause the workout and confirm the old deadline cannot resume. Test blank, positive and zero rest. Check visual cue, sound and vibration separately, with notifications allowed and denied, silent mode, Do Not Disturb, battery saver, screen lock, navigation, suspended process and reopening. Distinguish OS suppression from duplicate application alerts.
3. Exercise the Android picker on a normal template, copy, free workout, plan event, manual event, summary and history. Verify actual JPEG, PNG, HEIC and WebP decoding where supported. Revoke access, try a corrupted file and simulate insufficient storage. Confirm the previous image survives a failure. Reopen offline after temporary access expires. Change or remove one copy and inspect the original.
4. Compare identical completed sets across active workout, history and Agenda. Include blank, mixed, partial and invalid legacy rows. Confirm planned values never appear as recorded values.
5. Complete a first activity near local midnight, select a goal and finish a second workout. Check both flame locations, counts and reward IDs after a timezone change and process restart. Confirm missed weekdays, weekend bridges, rest, one freeze per date, the weekly cap, 7 and 30 day prompts, reduced motion and no repeated celebration.
6. Run Personal offline. Save incomplete preferences, review exclusions, generate different splits, edit before saving, duplicate and switch plans. Edit future dates and verify existing session snapshots, execution, history and muscle map. Check a plan with no eligible candidates. Verify no XP from plan management.
7. Inspect all five tabs with TalkBack, large fonts, dark and light settings, keyboard, Android back, narrow screens and rotation where supported. Exercise empty, error, confirmation and retry paths. Check app-private storage and redacted logs.
8. Run the local authentication flow and existing database policy tests against a disposable local Supabase stack before release. Keep credentials out of source, logs and build artifacts.
