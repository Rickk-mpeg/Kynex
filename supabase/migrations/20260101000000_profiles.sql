create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  locale text not null default 'pt-BR' check (locale = 'pt-BR'),
  timezone text not null check (char_length(timezone) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert (id, display_name, timezone), update (display_name, timezone), delete
  on public.profiles to authenticated;

create policy "Perfil privado" on public.profiles for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create function public.check_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Fuso inválido';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger validate_profile before insert or update on public.profiles
  for each row execute function public.check_profile();
