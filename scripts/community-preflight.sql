-- 0.5.8. Somente catálogo. Executar ANTES da 061000 no projeto conferido pelo operador.
-- Uma divergência exige reconciliação manual. Não autoriza reset nem db push.
do $$
declare t text; f text;
begin
 foreach t in array array['public.profiles','public.activity_archive','public.social_signal',
  'kynex_private.members','kynex_private.invites','kynex_private.pairs','kynex_private.messages',
  'kynex_private.reports','kynex_private.posts','kynex_private.responses','kynex_private.handles',
  'kynex_private.limits','kynex_private.records','kynex_private.receipts','kynex_private.participation']
 loop
  if not exists(select from pg_catalog.pg_class where oid=to_regclass(t) and relkind='r' and relrowsecurity)
  then raise exception 'Base ausente ou sem RLS em %',t;end if;
  if t like 'kynex_private.%' and (has_table_privilege('authenticated',t,'select,insert,update,delete')
    or has_table_privilege('anon',t,'select,insert,update,delete'))
  then raise exception 'Permissão direta inesperada em %',t;end if;
 end loop;
 foreach f in array array['public.account_social(text,uuid,text,uuid)','public.account_identity(text,text,text)',
 'public.social_inbox(uuid,uuid,bigint,bigint)','public.cloud_exchange(uuid,bigint,jsonb,boolean,boolean)',
 'kynex_private.activity_day(text,jsonb)','kynex_private.refresh_duo(uuid)','kynex_private.protect_contact()']
 loop
  if to_regprocedure(f) is null then raise exception 'Função de base ausente em %',f;end if;
 end loop;
 if not exists(select from pg_catalog.pg_constraint where conrelid='kynex_private.posts'::regclass
    and conname='posts_sport_check' and contype='c') then raise exception 'Revisar domínio de modalidade';end if;
 foreach t in array array['community_preferences','community_groups','group_content','group_events','feed_reports',
 'review_cases','community_media_budget','contact_blocks']
 loop
  if to_regclass('kynex_private.'||t) is not null then raise exception 'Community já iniciada em %',t;end if;
 end loop;
 if to_regprocedure('public.community_api(text,jsonb)') is not null then raise exception 'Revisar RPC Community';end if;
end$$;
