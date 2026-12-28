import {useEffect,useSyncExternalStore} from 'react';
import {getItemAsync,setItemAsync} from '../data/credentials';
import {community} from '../social/communityApi';
import {prefKey,validPrefs,decodePrefs,type Preferences} from './preferences';
import {accountScope} from '../social/identity';

type Snapshot=ReturnType<typeof decodePrefs>&{loaded:boolean;failed:boolean};
const empty:Snapshot={...decodePrefs(null),loaded:false,failed:false};
const observers=new Set<()=>void>();
const subscribe=(cb:()=>void)=>{observers.add(cb);return ()=>{observers.delete(cb)}};
let lastOwner='',snapshot=empty,chain=Promise.resolve();
function publish(owner:string,next:Snapshot){
  if(owner!==lastOwner)return;
  snapshot=next;
  observers.forEach(cb=>cb());
}
function queue(job:()=>Promise<void>){
  const next=chain.then(job);
  chain=next.catch(()=>{});
  return next;
}
export function syncPrefs(owner:string,online:boolean,value?:Preferences){
  return queue(async()=>{
    if(owner!==lastOwner)throw Error('Conta alterada.');
    const key=prefKey(owner);
    const local=owner==='demo-local';
    const draft=value?{value,pending:!local}:decodePrefs(await getItemAsync(key));
    if(value && !validPrefs(value))throw Error('Preferências inválidas.');
    if(value)await setItemAsync(key,JSON.stringify(draft));
    publish(owner,{...draft,loaded:true,failed:false});
    if(local||!online||accountScope()!==owner)return;
    try{
      const result=await community<Preferences>(owner,draft.pending?'save_preferences':'preferences',draft.pending?draft.value:{});
      if(!validPrefs(result)||owner!==lastOwner)throw Error();
      const confirmed={value:result,pending:false};
      await setItemAsync(key,JSON.stringify(confirmed));
      publish(owner,{...confirmed,loaded:true,failed:false});
    }catch{publish(owner,{...draft,loaded:true,failed:true})}
  });
}
export function usePrefSync(owner:string|undefined,online:boolean){
  useEffect(()=>{
    lastOwner=owner??'';
    snapshot=empty;
    observers.forEach(cb=>cb());
    if(owner)void syncPrefs(owner,online).catch(()=>publish(owner,{...empty,loaded:true,failed:true}));
    return ()=>{lastOwner='';snapshot=empty};
  },[owner,online]);
}
export function usePrefs(owner:string){
  return useSyncExternalStore(subscribe,()=>owner===lastOwner?snapshot:empty);
}
