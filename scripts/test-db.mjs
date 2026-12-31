import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';

const preflight = 'scripts/community-preflight.sql';

async function rejectPartialSchemas(db) {
  // These changes exist only inside transactions of the disposable fixture.
  for (const [ddl, expected] of [
    ['create table kynex_private.group_receipts(id int)', 'Community/Foundation já iniciada'],
    ['alter table kynex_private.messages add column reply_to bigint', 'Coluna posterior à base'],
    ['create function public.direct_chat() returns int language sql as $$select 1$$', 'Função posterior à base'],
    ['alter table kynex_private.records disable row level security', 'Base ausente ou sem RLS'],
    ['grant select on kynex_private.records to authenticated', 'Permissão direta inesperada'],
    ['create or replace function kynex_private.protect_contact() returns trigger language plpgsql as $$begin return new;end$$', 'Reconciliar função da base'],
  ]) {
    await db.exec('begin');
    try {
      await db.exec(ddl);
      try {
        await db.exec(readFileSync(preflight, 'utf8'));
        throw new Error('Preflight accepted partial schema: ' + ddl);
      } catch (e) {
        if (!e.message.includes(expected)) throw e;
      }
      console.log('PASS preflight rejects:', expected);
    } finally {
      await db.exec('rollback');
    }
  }
}

async function run(upgrade) {
  const db = new PGlite();
  const legacyTests = ['scripts/test-social.sql', 'scripts/test-community.sql'];
  const admissionTest = 'scripts/test-homologation-admission.sql';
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
          ...(n === '20261228061000_community_streak.sql'
            ? [preflight, ...(upgrade ? ['scripts/upgrade-seed.sql'] : [])]
            : []),
          ...(n.endsWith('_homologation_admission.sql') && !upgrade ? legacyTests : []),
          'supabase/migrations/' + n,
          ...(n.endsWith('_homologation_admission.sql')
            ? [...(upgrade ? [] : [admissionTest]), 'scripts/qa-admission-fixture.sql']
            : []),
        ]),
      ...(upgrade ? ['scripts/upgrade-verify.sql'] : readdirSync('scripts')
        .filter((n) => /^test-.*\.sql$/.test(n))
        .sort()
        .map((n) => 'scripts/' + n)
        .filter((n) => !legacyTests.includes(n) && n !== admissionTest)),
    ]) {
      try {
        await db.exec(readFileSync(path, 'utf8'));
        console.log('PASS', path);
        if (upgrade && path === preflight) await rejectPartialSchemas(db);
      } catch (e) {
        console.error(path, e.message, e.where, e.position);
        process.exitCode = 1;
        break;
      }
    }
  } finally {
    await db.close();
  }
}
await run(false);
if (!process.exitCode) await run(true);
