-- Private immutable records. No public access, rewards, photos or location columns.
create table public.activity_archive (
 owner uuid not null references auth.users(id) on delete cascade default auth.uid(),
 id uuid not null,
 payload jsonb not null,
 primary key(owner,id),
 check(jsonb_typeof(payload)='object' and payload ?& array['id','day','type','started','ended']
   and (payload->>'id')::uuid=id and payload->>'type' in ('Corrida','Caminhada','Pedal','Musculação')
   and (payload->>'ended')::bigint >= (payload->>'started')::bigint
   and not (payload ?| array['points','route','owner','xp','rewards','photo','notes'])
   and octet_length(payload::text)<=524288)
);
alter table public.activity_archive enable row level security;
revoke all on public.activity_archive from public,anon,authenticated;
grant select,insert,delete on public.activity_archive to authenticated;
create policy archive_owner on public.activity_archive for all to authenticated
 using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
