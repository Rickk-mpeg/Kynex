import {useState} from 'react';
import {Switch, View} from 'react-native';
import {useRouter} from 'expo-router';
import {Body,Button,Card,Field,row} from '../ui/kit';
import {useSession} from '../features/session';
import {categories,quiet,validPrefs,type Preferences} from './preferences';
import {syncPrefs,usePrefs} from './preferenceStore';

function Toggle({label,value,change}:{label:string;value:boolean;change:(value:boolean)=>void}){
  return <View style={[row,{minHeight:48}]}><View style={{flex:1}}><Body>{label}</Body></View>
    <Switch accessibilityLabel={label} value={value} onValueChange={change}/></View>
}
export function StreakSetup({owner}:{owner:string}){
  const {loaded,value,pending,failed}=usePrefs(owner);
  const {online}=useSession();
  const [edit,setEdit]=useState<Preferences>();
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  const router=useRouter();
  if(!loaded)return <Card><Body>Carregando preferências…</Body></Card>;
  const p=edit??value;
  const update=(delta:Partial<Preferences>)=>setEdit({...p,...delta});
  const save=async (prefs:Preferences)=>{
    if(busy)return;
    wait(true);fail('');
    try{await syncPrefs(owner,online,{...prefs,configured:true});setEdit(undefined)}
    catch{fail('Não foi possível salvar neste aparelho. Tente novamente.')}
    finally{wait(false)}
  };
  return <Card>
    {pending&&<Body>Salvo neste aparelho. Aguardando sincronização. As opções anteriores ainda podem valer no servidor.</Body>}
    {failed&&<Button quiet label="Tentar sincronizar novamente" onPress={()=>void syncPrefs(owner,online).catch(()=>fail('Armazenamento indisponível.'))}/>}
    {value.configured&&!edit?<Button quiet label="Configurações da ofensiva" onPress={()=>setEdit(value)}/>:<>
      <Body strong>{value.configured?'Configurações da ofensiva':'Conheça sua ofensiva'}</Body>
      <Body>A sequência acompanha sua rotina. Uma sessão finalizada com o mínimo de séries de um exercício ou uma atividade GPS válida (1 minuto, 50 metros e dois pontos) pode acender a chama uma vez por data local.</Body>
      <Body>Descanso também faz parte. Sábado e domingo são protegidos. Escolha até dois dias úteis na seção de dias protegidos abaixo. O congelamento pode preservar a sequência sem treino. Uma pausa anotada não altera a agenda semanal.</Body>
      <Body>Em dupla, os dois aceitam o convite. O dia segue Brasília e depende da sincronização de ambos. Dias cobertos preservam a dupla. Toques são opcionais e limitados a um por dupla por dia.</Body>
      <Toggle label="Lembrete na tela inicial enquanto o app estiver aberto" value={p.reminder} change={reminder=>update({reminder})}/>
      {p.reminder&&<Field label="Horário do lembrete em Brasília (HH:MM)" maxLength={5} value={p.time} onChangeText={time=>update({time})}/>}
      {owner!=='demo-local'&&<>
        <Toggle label="Avisos de ofensiva" value={p.alerts} change={alerts=>update({alerts})}/>
        <Toggle label="Permitir toques de duplas aceitas" value={p.nudges} change={nudges=>update({nudges})}/>
        <Toggle label="Permitir compartilhar o contador de hoje com amigos pelo Social" value={p.visible} change={visible=>update({visible})}/>
        <Body>O contador só é publicado quando você confirma no Social.</Body>
      </>}
      <Field label="Início do silêncio em Brasília (HH:MM)" maxLength={5} value={p.quietStart} onChangeText={quietStart=>update({quietStart})}/>
      <Field label="Fim do silêncio em Brasília (HH:MM)" maxLength={5} value={p.quietEnd} onChangeText={quietEnd=>update({quietEnd})}/>
      {owner!=='demo-local'&&value.configured&&Object.entries(categories).map(([key,label])=><Toggle key={key} label={label} value={!p.disabled.includes(key)} change={on=>update({disabled:on?p.disabled.filter(v=>v!==key):[...p.disabled,key]})}/>)}
      {!validPrefs(p)&&<Body>Use horários de 00:00 a 23:59.</Body>}
      {validPrefs(p)&&p.reminder&&quiet(p,p.time)&&<Body>O silêncio tem prioridade sobre o lembrete.</Body>}
      <Body>Você pode rever as opções em Configurações da ofensiva.</Body>
      <Button label="Salvar preferências" disabled={busy||!validPrefs(p)} onPress={()=>void save(p)}/>
      <Button quiet label={value.configured?'Cancelar alterações':'Pular por agora'} disabled={busy} onPress={()=>value.configured?setEdit(undefined):void save(value)}/>
      {value.configured&&<Button quiet label="Gerenciar duplas" onPress={()=>router.push('/ofensiva-amigos')}/>}
    </>}
    {!!error&&<Body>{error}</Body>}
  </Card>
}
export function Reminder({owner,now,covered}:{owner:string;now:number;covered:boolean}){
  const {value:p}=usePrefs(owner);
  if(covered||!p.reminder)return null;
  const clock=new Date(now).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
  return clock===p.time&&!quiet(p,clock)?<Card><Body>Como está sua rotina hoje? Você pode revisar sua agenda ou descansar.</Body></Card>:null;
}
