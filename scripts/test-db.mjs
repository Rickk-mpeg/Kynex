import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to anon,authenticated;`);
  for (const path of [
    ...readdirSync('supabase/migrations')
      .filter((n) => n.endsWith('.sql'))
      .sort()
      .flatMap((n) => [
        ...(n === '20261228061000_community_streak.sql' ? ['scripts/community-preflight.sql'] : []),
        'supabase/migrations/' + n,
      ]),
    ...readdirSync('scripts')
      .filter((n) => /^test-.*\.sql$/.test(n))
      .sort()
      .map((n) => 'scripts/' + n),
  ]) {
    try {
      await db.exec(readFileSync(path, 'utf8'));
      console.log('PASS', path);
    } catch (e) {
      console.error(path, e.message, e.where, e.position);
      process.exitCode = 1;
      break;
    }
  }
} finally {
  await db.close();
}
