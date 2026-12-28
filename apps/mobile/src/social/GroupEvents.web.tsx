import {useCallback,useEffect,useRef,useState} from 'react';
import {Body,Button,Card,Field} from '../ui/kit';
import {Actions,Choice} from '../strength/parts';
import {community} from './communityApi';
type EventItem={id:string;title:string;description:string;starts:string;zone:string;duration:number|null;canceled:boolean;editable:boolean;answer:'going'|'maybe'|'no'|null;going:number};
type Form={id?:string;title:string;description:string;local:string;zone:string;duration:string;nonce:string};
const answers={'going':'Vou','maybe':'Talvez','no':'Não vou'} as const;
const empty=():Form=>({title:'',description:'',local:'',zone:'America/Sao_Paulo',duration:'',nonce:crypto.randomUUID()});
function exportCalendar(e:EventItem){
 // Arquivo local opt-in, sem nome do grupo, descrição, presentes ou localização.
 const start=new Date(e.starts);
 const stamp=(date:Date)=>date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const end=e.duration?['DTEND:'+stamp(new Date(start.getTime()+e.duration*60000))]:[];
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//KYNEX//Calendario//PT-BR','BEGIN:VEVENT',
 'UID:'+crypto.randomUUID()+'@kynex','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),...end,'SUMMARY:Evento pessoal','END:VEVENT','END:VCALENDAR',''];
 const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='evento.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function localDate(e:EventItem){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:e.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(e.starts));
 const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return v.year+'-'+v.month+'-'+v.day+'T'+v.hour+':'+v.minute;
}
export function GroupEvents({owner,group,refresh,focus}:{owner:string;group:string;refresh:number;focus?:string}){
 const [focused,select]=useState(focus);
 const [data,set]=useState<EventItem[]>(),[more,setMore]=useState(false),[form,edit]=useState<Form>(),[error,fail]=useState(''),[busy,wait]=useState(false),[cancel,confirm]=useState<string>();
 const [now]=useState(Date.now);
 const version=useRef(0), lock=useRef(false);
 const invalidate=useCallback(()=>{version.current++},[]);
 const load=useCallback(async(after?:EventItem)=>{
   const seq=++version.current;
   try{const items=focused
     ? await community<EventItem[]>(owner,'event_focus',{group,id:focused})
     : await community<EventItem[]>(owner,'event_list',{group,...(after?{afterStart:after.starts,afterId:after.id}:{})});if(seq===version.current){set(prev=>after?[...(prev??[]),...items.filter(i=>!prev?.some(v=>v.id===i.id))]:items);setMore(items.length===20);fail('')}}
   catch{if(seq===version.current){set(undefined);setMore(false);edit(undefined);confirm(undefined);fail('Agenda indisponível. Atualize para conferir o acesso.');}}
 },[owner,group,focused]);
 useEffect(()=>{const timer=setTimeout(()=>{set(undefined);setMore(false);edit(undefined);confirm(undefined)},0);return ()=>clearTimeout(timer)},[owner,group]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return ()=>{clearTimeout(timer);invalidate()}},[load,refresh,invalidate]);
 async function run(action:string,payload:Record<string,unknown>){
  if(lock.current)return;lock.current=true;wait(true);fail('');
  try{await community(owner,action,{...payload,group});edit(undefined);confirm(undefined);await load()}
  catch{fail('Não foi possível confirmar a operação. Confira os dados e tente novamente.')}
  finally{lock.current=false;wait(false)}
 }
 const update=(patch:Partial<Form>)=>edit(prev=>prev?{...prev,...patch}:prev);
 return <Card>
  <Body strong>Calendário coletivo</Body>
  <Body>Participar é opcional. Eventos não afetam seu treino, descanso ou ofensiva.</Body>
  {!!error&&<Body>{error}</Body>}
  <Button quiet label="Atualizar calendário" disabled={busy} onPress={()=>void load()}/>
  {!data&&!error&&<Body>Consultando eventos…</Body>}
  {focused&&<Button quiet label="Ver calendário completo" disabled={busy} onPress={()=>select(undefined)}/>}
  {data?.length===0&&<Body>{focused?'Evento indisponível.':'Nenhum evento neste calendário.'}</Body>}
  {data&&!form&&!focused&&<Button label="Criar evento" disabled={busy} onPress={()=>edit(empty())}/>}
  {form&&<>
    <Field label="Título" maxLength={100} value={form.title} onChangeText={title=>update({title})}/>
    <Field label="Descrição (sem informações sensíveis)" maxLength={400} value={form.description} onChangeText={description=>update({description})}/>
    <Field label="Data e hora (AAAA-MM-DDTHH:MM)" value={form.local} maxLength={16} onChangeText={local=>update({local})}/>
    <Actions>{['America/Sao_Paulo','UTC'].map(zone=><Choice key={zone} label={zone==='UTC'?'UTC':'Brasília'} selected={form.zone===zone} onPress={()=>update({zone})}/>)}</Actions>
    <Field label="Duração em minutos (opcional)" value={form.duration} keyboardType="numeric" maxLength={3} onChangeText={duration=>update({duration})}/>
    <Button label="Salvar evento" disabled={busy||form.title.trim().length<3||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(form.local)||!!form.duration&&(!/^\d+$/.test(form.duration)||Number(form.duration)<1||Number(form.duration)>720)} onPress={()=>void run(form.id?'event_edit':'event_create',{...form,duration:form.duration?Number(form.duration):null})}/>
    <Button quiet label="Cancelar edição" disabled={busy} onPress={()=>edit(undefined)}/>
  </>}
  {data?.map(e=><Card key={e.id}>
   <Body strong>{e.title}{e.canceled?' · Cancelado':''}</Body>
   <Body>{new Date(e.starts).toLocaleString('pt-BR',{timeZone:e.zone})} · {e.zone}</Body>
   {!!e.description&&<Body>{e.description}</Body>}
   {!!e.duration&&<Body>{e.duration} min</Body>}
   {!e.canceled&&<>
    <Body>Presença confirmada · {e.going}</Body>
    <Button quiet label="Exportar horário para calendário (.ics)" disabled={busy} onPress={()=>{try{exportCalendar(e)}catch{fail('Não foi possível exportar o horário.')}}}/>
    <Body>O arquivo inclui só data, horário e título genérico. Nenhum convite será enviado.</Body>
    {Date.parse(e.starts)>now&&<Actions>{Object.entries(answers).map(([answer,label])=><Choice key={answer} label={label} selected={e.answer===answer} disabled={busy} onPress={()=>void run('event_answer',{id:e.id,answer})}/>)}</Actions>}
    {e.editable&&<>
     <Button quiet label="Editar evento" disabled={busy} onPress={()=>edit({id:e.id,title:e.title,description:e.description,local:localDate(e),zone:e.zone,duration:e.duration?String(e.duration):'',nonce:crypto.randomUUID()})}/>
     {cancel===e.id?<><Body>Confirmar cancelamento para todos os membros?</Body><Button label="Confirmar cancelamento" disabled={busy} onPress={()=>void run('event_cancel',{id:e.id})}/><Button quiet label="Manter evento" onPress={()=>confirm(undefined)}/></>:<Button quiet label="Cancelar evento" disabled={busy} onPress={()=>confirm(e.id)}/>}
    </>}
   </>}
  </Card>)}
  {more&&<Button quiet label="Mais eventos" disabled={busy} onPress={()=>void load(data?.at(-1))}/>}
 </Card>;
}
