-- 0.6A. Somente catálogo. Executar ANTES da 061000 no projeto conferido pelo operador.
-- Uma divergência exige reconciliação manual. Não autoriza reset nem db push.
do $$
declare t text; f text; item record;
begin
 if current_setting('server_version_num')::int<150000 then raise exception 'PostgreSQL 15 ou superior necessário';end if;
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
    and conname='posts_sport_check' and contype='c'
    and pg_get_constraintdef(oid)=$check$CHECK ((sport = ANY (ARRAY['Musculação'::text, 'Corrida'::text, 'Caminhada'::text, 'Pedal'::text])))$check$) then raise exception 'Revisar domínio de modalidade';end if;
 -- A ausência de objetos é obrigatória para este caminho específico de upgrade.
 foreach t in array array['community_preferences','pair_mutes','nudge_days','community_notices',
 'community_groups','group_members','group_invites','group_reports','group_content','group_reactions',
 'group_receipts','group_content_limits','group_content_reports','group_events','group_attendance',
 'feed_reports','direct_reports','review_cases','review_history','community_media_budget','contact_blocks',
 'chat_preferences','ficha_limits','support_operators','support_flags','support_audit','support_tickets']
 loop
  if to_regclass('kynex_private.'||t) is not null then raise exception 'Community/Foundation já iniciada em %',t;end if;
 end loop;
 for item in select * from (values ('pairs','best_duo'),('posts','body'),('posts','picture'),
 ('messages','reply_to'),('messages','shared_ficha')) as new_columns(tbl,col)
 loop
  if exists(select from pg_attribute where attrelid=to_regclass('kynex_private.'||item.tbl)
    and attname=item.col and attnum>0 and not attisdropped)
  then raise exception 'Coluna posterior à base: %.%',item.tbl,item.col;end if;
 end loop;
 for item in select n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='public' and p.proname in ('community_api','group_api','group_content','group_events',
 'friends_feed','direct_chat','shared_ficha','support_api','session_summary'))
 or (n.nspname='kynex_private' and p.proname in ('preferences_for','notice_allowed','community_notify',
 'notice_on_change','check_streak_visibility','quiet_day','remember_duo','duo_detail','community_api',
 'group_blocked','group_access','group_invite_allowed','group_owner_departure','group_summary','group_api',
 'content_visible','group_content_signal','group_content_api','group_attendance_departure','group_event_api',
 'message_report','queue_review','review_case','notice_target','membership_notice','focus_event',
 'group_departure_signal','community_media_change','retain_block','restore_blocks','community_export',
 'silence_chat','chat_signal','direct_chat','chat_inbox','valid_shared_ficha','shared_ficha','support_api','session_summary'))
 loop
  raise exception 'Função posterior à base: %.%',item.nspname,item.proname;
 end loop;
 -- Os três corpos de funções legadas substituídos nas migrations pendentes devem
 -- corresponder à base 055000. Hash de catálogo sem ler dados de usuários.
 -- Divergências, inclusive formatação do SQL, exigem revisão manual.
 for item in select * from (values
 ('kynex_private.protect_contact()','0e6469f200be2914344b63e0fcfa396f'),
 ('kynex_private.account_data(uuid,text)','0ac35f52ea4ceb802676a96e81422df5'),
 ('public.social_inbox(uuid,uuid,bigint,bigint)','575a99257c0f150ff6e965fa90f0266d')
 ) as baseline(signature,body_hash)
 loop
  if not exists(select from pg_proc where oid=to_regprocedure(item.signature)
    and md5(btrim(prosrc))=item.body_hash)
  then raise exception 'Reconciliar função da base: %',item.signature;end if;
 end loop;
end$$;
