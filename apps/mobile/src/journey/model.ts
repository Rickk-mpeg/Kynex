import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout } from '../strength/model';

export type JourneyEvent = {
  id: string;
  date: string;
  title: string;
  kind: 'workout' | 'rest' | 'protected';
  templateId?: string;
  recurring?: boolean;
};
export type XpEntry = { id: string; at: number; amount: number; reason: string };
export const levelFor = (xp: number) => {
  let level = 1, spent = 0, need = 100;
  while (xp >= spent + need) { spent += need; level++; need = 100 + 50 * (level - 1); }
  return { level, current: xp - spent, need, title: level >= 50 ? 'Lendário' : level >= 35 ? 'Veterano' : level >= 20 ? 'Evolução' : level >= 10 ? 'Dedicado' : level >= 5 ? 'Explorador' : 'Iniciante' };
};
export const dayKey = (time: number | Date) => {
  const d = time instanceof Date ? time : new Date(time);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
export function journeyRepository(db: SQLiteDatabase, owner: string) {
  const list = <T>(kind: string) => db.getAllSync<{payload:string}>(
    'SELECT payload FROM journey_records WHERE owner=? AND kind=? ORDER BY rowid DESC', owner, kind
  ).map(r => JSON.parse(r.payload) as T);
  const put = (kind:string,id:string,value:unknown) => db.runSync(
    'INSERT OR REPLACE INTO journey_records(owner,kind,id,payload) VALUES(?,?,?,?)', owner,kind,id,JSON.stringify(value)
  );
  return {
    events: () => list<JourneyEvent>('event'),
    xp: () => list<XpEntry>('xp'),
    saveEvent: (event:JourneyEvent) => put('event',event.id,event),
    deleteEvent: (id:string) => db.runSync('DELETE FROM journey_records WHERE owner=? AND kind=? AND id=?',owner,'event',id),
    addXp(entry:XpEntry) { put('xp',entry.id,entry); },
  };
}
export function derivedXp(history: Workout[], stored: XpEntry[]) {
  const workout = history.map(w => ({ id:'workout:'+w.id, at:w.ended ?? w.started, amount:40, reason:'Treino concluído' }));
  const all = [...stored, ...workout].filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i);
  return { total: all.reduce((n,x)=>n+x.amount,0), entries: all.sort((a,b)=>b.at-a.at) };
}
export function streak(history: Workout[], events: JourneyEvent[], now = new Date()) {
  const done = new Set(history.map(w=>dayKey(w.ended ?? w.started)));
  let count=0;
  for(let i=0;i<366;i++){
    const d=new Date(now); d.setHours(12,0,0,0); d.setDate(d.getDate()-i);
    const key=dayKey(d); const planned=events.filter(e=>e.date===key);
    const protectedDay=planned.some(e=>e.kind==='rest'||e.kind==='protected') || (!planned.length && (d.getDay()===0||d.getDay()===6));
    const expected=planned.some(e=>e.kind==='workout');
    if(done.has(key)||protectedDay){ if(done.has(key)||expected||protectedDay) count++; continue; }
    if(!expected && i===0) continue;
    if(expected) break;
  }
  return count;
}
