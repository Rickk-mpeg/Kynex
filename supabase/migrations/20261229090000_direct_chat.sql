-- A leitura da caixa continua privada. Só há sinal compartilhado após autorização
-- explícita do leitor nesta amizade. A remoção da amizade limpa o consentimento.
create table kynex_private.chat_preferences (
 pair uuid references kynex_private.pairs on delete cascade,
 member uuid references kynex_private.members on delete cascade,
 muted boolean not null default false,
 share_reads boolean not null default false,
 share_typing boolean not null default false,
 shared_seen bigint check(shared_seen is null or (shared_seen > 0 and share_reads)),
 typing_until timestamptz check(typing_until is null or share_typing),
 primary key(pair,member)
);
create index chat_preferences_member on kynex_private.chat_preferences(member);
alter table kynex_private.chat_preferences enable row level security;
revoke all on kynex_private.chat_preferences from public,anon,authenticated;

-- Não copiar texto nem fotos. Quando a mensagem de origem sair, a resposta permanece.
alter table kynex_private.messages add column reply_to bigint references kynex_private.messages on delete set null;
create index messages_reply on kynex_private.messages(reply_to) where reply_to is not null;

-- O silenciamento do contato inteiro permanece independente.
create function kynex_private.silence_chat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from kynex_private.chat_preferences c join kynex_private.members m on m.id=c.member
   where c.pair=new.pair and m.account=new.owner and c.muted) then return null; end if;
 return new;
end $$;
create trigger silence_chat before insert on kynex_private.community_notices
 for each row when (new.kind='message') execute function kynex_private.silence_chat();

-- Só um sinal de invalidação, sem id da conversa, texto, horário de leitura ou nome.
create function kynex_private.chat_signal(recipient uuid) returns void
language sql set search_path='' as $$
 insert into public.social_signal(owner)
 select account from kynex_private.members where id=recipient and account is not null
 on conflict(owner) do update set changed=clock_timestamp()
$$;
revoke all on function kynex_private.silence_chat(),kynex_private.chat_signal(uuid) from public,anon,authenticated;

create function kynex_private.direct_chat(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('direct_chat',40); me uuid; other uuid; pid uuid;
 target bigint; nonce uuid; body_text text; result jsonb; existing kynex_private.messages;
 enabled boolean; now_at timestamptz:=clock_timestamp();
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4096
   then raise exception 'invalid_request';end if;
 pid:=(payload->>'pair')::uuid;
 -- Mesma ordem de locks do endpoint legado, evitando ciclo entre dois envios
 -- concorrentes da mesma conta. A chamada interna também contabiliza o envio.
 if action='reply' then perform kynex_private.guard('social',120);end if;
 select id into me from kynex_private.members where account=u for update;
 select case when a=me then b else a end into other from kynex_private.pairs
   where id=pid and me in(a,b) and status='accepted' for update;
 if not found then raise exception 'unavailable';end if;

 if action='reply' then
   target:=(payload->>'replyTo')::bigint;
   nonce:=(payload->>'nonce')::uuid;
   body_text:=btrim(payload->>'body');
   if nonce is null or length(coalesce(body_text,'')) not between 1 and 500
     or not exists(select from kynex_private.messages where id=target and pair=pid)
     then raise exception 'invalid_request';end if;
   select * into existing from kynex_private.messages where sender=me and request_id=nonce;
   if found then
     if existing.pair<>pid or existing.reply_to is distinct from target or existing.body<>body_text
       then raise exception 'invalid_request';end if;
     return kynex_private.community('state',pid,'',null);
   end if;
   -- Reutiliza os limites, validações, notificações e a mesma transação de envio.
   result:=kynex_private.community('send',pid,body_text,nonce);
   update kynex_private.messages set reply_to=target where pair=pid and sender=me and request_id=nonce;
   if not found then raise exception 'unavailable';end if;
   return result;
 elsif action='typing' then
   -- Nenhum histórico. Uma validade de seis segundos por conversa, no máximo um sinal a cada 3s.
   update kynex_private.chat_preferences set typing_until=now_at+interval '6 seconds'
     where member=me and pair=pid and share_typing and
       (typing_until is null or typing_until<=now_at+interval '3 seconds');
   if found then perform kynex_private.chat_signal(other);end if;
 elsif action in ('reads','indicate','mute') and jsonb_typeof(payload->'enabled')='boolean' then
   enabled:=(payload->>'enabled')::boolean;
   insert into kynex_private.chat_preferences(pair,member) values(pid,me) on conflict do nothing;
   if action='reads' then
     update kynex_private.chat_preferences set share_reads=enabled,shared_seen=null
       where pair=pid and member=me and share_reads<>enabled;
   elsif action='indicate' then
     update kynex_private.chat_preferences set share_typing=enabled,typing_until=null
       where pair=pid and member=me and share_typing<>enabled;
   else
     update kynex_private.chat_preferences set muted=enabled where pair=pid and member=me;
   end if;
   if found and not enabled and action<>'mute' then perform kynex_private.chat_signal(other);end if;
 else raise exception 'invalid_request';
 end if;
 return '{"ok":true}';
end $$;
create function public.direct_chat(action text,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.direct_chat(action,payload)
$$;
revoke all on function kynex_private.direct_chat(text,jsonb),public.direct_chat(text,jsonb) from public,anon;
grant execute on function kynex_private.direct_chat(text,jsonb),public.direct_chat(text,jsonb) to authenticated;

-- Preserva os clientes anteriores e a paginação. A RPC original valida conta,
-- amizade, cursor, limites e trava a relação contra bloqueios durante a leitura.
create function kynex_private.chat_inbox(expected uuid, conversation uuid, older_than bigint, through_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 page jsonb:=kynex_private.inbox(expected,conversation,older_than,through_id);
 me uuid; other uuid; last_received bigint; quotes jsonb;
 mine kynex_private.chat_preferences; theirs kynex_private.chat_preferences;
begin
 if conversation is null then return page;end if;
 select id into me from kynex_private.members where account=expected;
 select case when a=me then b else a end into other from kynex_private.pairs
   where id=conversation and me in(a,b) and status='accepted';
 if not found then raise exception 'unavailable';end if;
 if through_id is not null then
   select id into last_received from kynex_private.messages
     where pair=conversation and id<=through_id and sender=other order by id desc limit 1;
   update kynex_private.chat_preferences set shared_seen=last_received
     where pair=conversation and member=me and share_reads and coalesce(shared_seen,0)<last_received;
   if found then perform kynex_private.chat_signal(other);end if;
 end if;
 select * into mine from kynex_private.chat_preferences where pair=conversation and member=me;
 select * into theirs from kynex_private.chat_preferences where pair=conversation and member=other;
 select coalesce(jsonb_object_agg(q.id,jsonb_build_object('id',m.id,'mine',m.sender=me,
   'body',left(m.body,100))),'{}') into quotes from (
   select id,reply_to from kynex_private.messages where pair=conversation
     and (older_than is null or id<older_than) and (through_id is null or id<=through_id)
     order by id desc limit 50
 ) q join kynex_private.messages m on m.id=q.reply_to and m.pair=conversation;
 return page||jsonb_build_object('replies',quotes,'chat',jsonb_build_object(
   'muted',coalesce(mine.muted,false),'shareReads',coalesce(mine.share_reads,false),
   'shareTyping',coalesce(mine.share_typing,false),'seen',theirs.shared_seen,
   'typingMs',greatest(0,least(6000,coalesce(floor(extract(epoch from (theirs.typing_until-clock_timestamp()))*1000),0)))));
end $$;
revoke all on function kynex_private.chat_inbox(uuid,uuid,bigint,bigint) from public,anon;
grant execute on function kynex_private.chat_inbox(uuid,uuid,bigint,bigint) to authenticated;

create or replace function public.social_inbox(expected uuid, conversation uuid default null,
 older_than bigint default null, through_id bigint default null)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.chat_inbox(expected,conversation,older_than,through_id)
$$;
