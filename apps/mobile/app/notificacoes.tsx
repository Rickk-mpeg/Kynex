import {useCallback,useRef,useState} from 'react';
import {useFocusEffect,useRouter} from 'expo-router';
import {Body,Button,Card,Screen,Title} from '../src/ui/kit';
import {AppState} from 'react-native';
import {configured, remote} from '../src/data/remote';
import {useSession} from '../src/features/session';
import {categories} from '../src/journey/preferences';
import {community} from '../src/social/communityApi';
type Notice={id:number;at:string;kind:string;read:boolean;pair?:string};
export default function Notifications(){
 const {account,online}=useSession();
 return <AccountNotices key={account?.id+String(online)} owner={account?.id} online={online}/>;
}
function AccountNotices({owner,online}:{owner?:string;online:boolean}){
 const router=useRouter();
 const [items,set]=useState<Notice[]>([]),[error,fail]=useState(''),[busy,wait]=useState(false),[more,next]=useState(false);
 const version=useRef(0),opening=useRef(false);
 const load=useCallback(async(before?:number)=>{
  if(!owner||!online||opening.current)return;
  const seq=++version.current;
  wait(true);fail('');
  try{
   const page=await community<Notice[]>(owner,'notifications',before?{before}:{});
   if(seq!==version.current)return;
   next(page.length===30);
   set(prev=>before?[...prev,...page.filter(n=>!prev.some(i=>i.id===n.id))]:page);
  }catch{if(seq===version.current)fail('Não foi possível buscar os avisos.')}
  finally{if(seq===version.current)wait(false)}
 },[owner,online]);
 useFocusEffect(useCallback(()=>{
   if(!owner || owner==='demo-local' || !configured || !online)return;
   void load();
   let timer:ReturnType<typeof setTimeout>;
   const channel=remote().channel('notices-'+owner).on('postgres_changes',{
     event:'*',schema:'public',table:'social_signal',filter:'owner=eq.'+owner
   },()=>{clearTimeout(timer);timer=setTimeout(()=>void load(),350)}).subscribe();
   const sub=AppState.addEventListener('change',state=>{if(state==='active')void load()});
   return ()=>{version.current++;opening.current=false;clearTimeout(timer);sub.remove();void remote().removeChannel(channel)};
 },[load,owner,online]));
 async function mark(n?:Notice){
  if(!owner||busy||!online||opening.current)return;
  opening.current=true;
  const seq=++version.current;
  wait(true);fail('');
  try{
   if(!n?.read)await community(owner,'read',n?{id:n.id}:{});
   if(seq!==version.current)return;
   set(prev=>prev.map(i=>!n||i.id===n.id?{...i,read:true}:i));
   if(n){
    if(n.kind==='nudge'||n.kind.startsWith('duo_'))router.push('/ofensiva-amigos');
    else if(n.kind==='message'&&n.pair)router.push({pathname:'/social',params:{aba:'Chats',conversa:n.pair}});
    else if(n.kind.startsWith('group_')||(!n.pair&&['reaction','comment'].includes(n.kind))){
      const target=n.kind==='group_invite'?{}:await community<Record<string,string>>(owner,'destination',{id:n.id});
      if(seq===version.current)router.push({pathname:'/social',params:{aba:'Grupos',...target}});
    }else router.push({pathname:'/social',params:{aba:['reaction','comment'].includes(n.kind)?'Feed':'Amigos'}});
   }
  }catch{if(seq===version.current)fail('Não foi possível concluir. Atualize os avisos e tente de novo.')}
  finally{if(seq===version.current){opening.current=false;wait(false)}}
 }
 return <Screen>
  <Button quiet label="‹ Voltar" onPress={()=>router.canGoBack()?router.back():router.replace('/social')}/>
  <Title>Notificações</Title>
  <Button quiet label="Preferências de avisos" onPress={()=>router.push('/ofensiva')}/>
  {owner==='demo-local'||!configured?<Body>Entre na conta KYNEX para consultar os avisos sociais.</Body>:!online?<Body>Sem conexão. Reconecte para consultar os avisos.</Body>:<>
   {busy&&<Body>Atualizando…</Body>}
   {!!error&&<Body>{error}</Body>}
   <Button quiet disabled={busy} label="Atualizar avisos" onPress={()=>void load()}/>
   {!busy&&!error&&!items.length&&<Body>Nenhum aviso por enquanto.</Body>}
   {items.some(i=>!i.read)&&<Button disabled={busy} label="Marcar todas como lidas" onPress={()=>void mark()}/>}
   {items.map(i=><Card key={i.id}><Body strong={!i.read}>{i.read?'Lida':'Nova'} · {new Date(i.at).toLocaleString('pt-BR')}</Body>
    <Button quiet disabled={busy} label={categories[i.kind]??'Abrir aviso'} onPress={()=>void mark(i)}/></Card>)}
   {more&&<Button disabled={busy} label="Carregar anteriores" onPress={()=>void load(items.at(-1)?.id)}/>}
  </>}
 </Screen>
}
