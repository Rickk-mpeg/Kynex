-- Calendário coletivo: somente dados sintéticos e transação revertida.
begin;
insert into auth.users(id,email_confirmed_at)
 select ('43aea645-123b-433f-b1a1-24a10000000'||n)::uuid,now() from generate_series(1,3) n;
set local role anon;
do $$begin
 begin perform public.group_events('event_list');assert false;exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$
declare
 a_id uuid:='43aea645-123b-433f-b1a1-24a100000001'; b_id uuid:='43aea645-123b-433f-b1a1-24a100000002';
 c_id uuid:='43aea645-123b-433f-b1a1-24a100000003';
 a_member uuid; b_member uuid; gid uuid; eid uuid; opts jsonb; action_data jsonb; data jsonb;
 t text:=to_char((now()+interval '2 days') at time zone 'America/Sao_Paulo','YYYY-MM-DD"T"HH24:MI');
begin
 perform set_config('request.jwt.claim.sub',a_id::text,true);
 perform public.account_identity('connect','qa_event_a');
 select id into a_member from kynex_private.members where account=a_id;
 perform set_config('request.jwt.claim.sub',b_id::text,true);
 perform public.account_identity('connect','qa_event_b');
 select id into b_member from kynex_private.members where account=b_id;
 perform set_config('request.jwt.claim.sub',c_id::text,true);
 perform public.account_identity('connect','qa_event_c');
 insert into kynex_private.community_groups(creator,name,request_id) values(a_member,'Grupo de agenda',gen_random_uuid()) returning id into gid;
 insert into kynex_private.group_members(group_id,member_id,role) values(gid,a_member,'owner'),(gid,b_member,'member');
 opts:=jsonb_build_object('group',gid);
 action_data:=opts||jsonb_build_object('title','Encontro opcional','description','Conversa virtual','local',t,'zone','America/Sao_Paulo','duration',30,'nonce',gen_random_uuid());
 execute 'set local role authenticated';
 begin perform public.group_events('event_list',opts);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 begin perform public.group_events('event_create',action_data);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 perform set_config('request.jwt.claim.sub',a_id::text,true);
 begin perform 1 from kynex_private.group_events;assert false;exception when insufficient_privilege then null;end;
 begin perform public.group_events('event_create',action_data||'{"zone":"nonsense"}');assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 eid:=(public.group_events('event_create',action_data)->>'id')::uuid;
 assert eid is not null and (public.group_events('event_create',action_data)->>'id')::uuid=eid;
 data:=public.group_events('event_list',opts);
 assert jsonb_array_length(data)=1 and data->0->>'editable'='true' and data->0->>'going'='0';
 assert (data->0->>'starts')::timestamptz=(t::timestamp at time zone 'America/Sao_Paulo');
 perform set_config('request.jwt.claim.sub',b_id::text,true);
 assert public.group_events('event_list',opts)->0->>'editable'='false';
 begin perform public.group_events('event_edit',action_data||jsonb_build_object('id',eid));assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 begin perform public.group_events('event_cancel',opts||jsonb_build_object('id',eid));assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 perform public.group_events('event_answer',opts||jsonb_build_object('id',eid,'answer','going'));
 assert public.group_events('event_list',opts)->0->>'answer'='going';
 perform public.group_events('event_answer',opts||jsonb_build_object('id',eid,'answer','maybe'));
 assert public.group_events('event_list',opts)->0->'attendance'->>'maybe'='1';
 perform set_config('request.jwt.claim.sub',a_id::text,true);
 perform public.group_events('event_edit',action_data||jsonb_build_object('id',eid,'title','Evento atualizado'));
 assert public.group_events('event_list',opts)->0->>'title'='Evento atualizado';
 perform public.group_events('event_cancel',opts||jsonb_build_object('id',eid));
 assert public.group_events('event_list',opts)->0->>'canceled'='true';
 perform set_config('request.jwt.claim.sub',b_id::text,true);
 begin perform public.group_events('event_answer',opts||jsonb_build_object('id',eid,'answer','going'));assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 perform public.group_api('group_leave',opts);
 begin perform public.group_events('event_list',opts);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 execute 'reset role';
 assert not exists(select from kynex_private.group_attendance where event_id=eid);
end$$;
rollback;
