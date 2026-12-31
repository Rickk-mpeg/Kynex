export const initialPreferences = {
  configured:false,reminder:false,time:'18:00',nudges:false,visible:false,alerts:true,
  quietStart:'22:00',quietEnd:'08:00',disabled:[] as string[]
};
export type Preferences=typeof initialPreferences;
export const categories:Record<string,string>={
  friendship_request:'Pedido de amizade',friendship_accepted:'Amizade aceita',duo_invite:'Convite de dupla',duo_accepted:'Dupla formada',
  nudge:'Um toque de apoio',message:'Mensagem privada',reaction:'Reação',comment:'Comentário',
  group_invite:'Convite de grupo',group_membership:'Participação em grupo',group_message:'Mensagem de grupo',group_event:'Evento do grupo'
};
export function validPrefs(p:Preferences){
  return !!p && [p.time,p.quietStart,p.quietEnd].every(t=>typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    [p.configured,p.reminder,p.nudges,p.visible,p.alerts].every(b=>typeof b==='boolean') &&
    Array.isArray(p.disabled) && p.disabled.every(v=>typeof v==='string' && Object.hasOwn(categories,v)) && p.disabled.length<=12;
}
export function quiet(p:Preferences,time:string){
  const {quietStart:a,quietEnd:b}=p;
  return a<b?time>=a&&time<b:a!==b&&(time>=a||time<b);
}
export function reminderDue(p: Preferences, now: number, covered: boolean) {
  if (!p.configured || !p.reminder || covered) return false;
  const clock = new Date(now).toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  });
  return clock === p.time && !quiet(p, clock);
}
export const prefKey=(owner:string)=>'ky-community-v1.'+owner;
export function decodePrefs(raw:string|null){
  try{
    const item=JSON.parse(raw??'null');
    if(validPrefs(item?.value))return {value:item.value as Preferences,pending:item.pending===true};
  }catch{/* Preserve invalid cache until a confirmed read or explicit save. */}
  return {value:initialPreferences,pending:false};
}
