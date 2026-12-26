# KYNEX 0.4 web pilot

[Open the public test](https://kynex-04.snowypause64.chatgpt.site/). This scoped milestone adds the web client and optional Social. No APK build or Expo Go tunnel is required. Older release documents are historical. This test is not a production-readiness or legal compliance sign-off.

## Reproduce

1. Use Node 24 and npm ci from the workspace root. The native SQLite, photo and alert modules are unchanged at runtime on native targets.
2. On a new Supabase project, apply both 20261226 migrations in chronological order. The second opens registration. The first is kept for deployed migration history. Never deploy only the first. Use scripts/test-social.sql in a disposable test environment. It runs in a transaction and rolls back.
3. Provide EXPO_PUBLIC_SOCIAL_URL (HTTPS Supabase project URL) and EXPO_PUBLIC_SOCIAL_KEY (publishable key only) in the build environment. Missing configuration leaves offline training usable. The web export does not load .env files. Never supply private or service credentials.
4. Run npm run typecheck, npm run lint, npm test and npm run build:web. Serve apps/mobile/dist at the origin root over HTTPS, including nested route indexes, sw.js, manifest and all asset folders. Deploy a complete build at once. Roll back by redeploying the last compatible static build at the same origin. Never clear IndexedDB as a rollback. This deployment is independent of the GitHub branch.
5. On Android Chrome, open the link, select Install app or Add to Home screen. On iOS use Safari's share menu and Add to Home Screen. Open the installed version before entering data. Browser storage and installed app storage may differ.

## Local boundary

Web uses a single training profile per browser storage partition. SQL.js keeps the domain repositories and versioned migrations. After a committed write the browser stores a snapshot in IndexedDB. A Web Lock prevents concurrent writers. WebAssembly, IndexedDB and Web Locks are needed. Large databases and photo collections can make this snapshot approach expensive. Closing during a pending write or browser storage eviction can lose changes. No device sync or import from Expo, no cloud backup. Avoid shared devices. Signing out of Social does not remove local training data.

The service worker caches the versioned app shell and assets, never remote responses, social requests or authenticated URLs. Updates wait until previous windows close. A first successful online load is necessary. Browser photo capture and center cropping depend on format, permission and device support. Audio and vibration are best effort in the foreground only.

## Social boundary

Open enrollment by nickname. An independent high-entropy personal key is generated in Web Crypto and retained in localStorage on a private device. The server checks a digest. The key is a bearer credential. Save it to a password manager via the private copy button. Never share it. There is no email verification, recovery or revocation of individual devices. Local sign-out forgets the key. Deleting the Social profile removes the server record and dependent rows. Users share only the unrelated friendship UUID. No searchable directory. No workout, health, photo, personal streak or XP import.

Anonymous callers can execute the narrowly scoped RPC only. Private tables have RLS and no client grants. Check identity, pair membership, state and consent on every server action. Pair locks serialize messages, blocking and check-ins. Messages are text, not end-to-end encrypted. The last 50 appear in the UI with polling while visible. Duplicate sends use a request UUID. Reports block immediately and flag a pair for operator review. A report is tied to the pair and may disappear on account deletion. No automated moderation. Pilot throttles are basic, not comprehensive abuse protection.

The duo streak requires an accepted friendship and mutual opt-in. Each person manually checks in daily, rest included. Both check-ins by midnight in America/Sao_Paulo count once. A missed day resets only this pair. No XP or individual streak changes.

## Validation and next gates

Node tests include SQL.js migration, rollback and restore, worker routing and a mocked Social client. The SQL checks exercise real PostgreSQL as anon using fictional accounts. Device gates still include installation, offline relaunch and updates, camera, audio, large backups, direct-route reload and two physical users exchanging messages. Monitor free hosting and Supabase quotas. Availability is not guaranteed.

Before broader release, review moderation staffing, identity recovery and session revocation, abuse controls, privacy notices, retention, deletion, child safety and legal obligations. Full account authentication, owner-approved sync, native distribution and catalog expansion are separate milestones.
