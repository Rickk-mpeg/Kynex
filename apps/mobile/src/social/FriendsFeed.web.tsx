import {useCallback,useEffect,useRef,useState} from 'react';
import {Body,Button,Card,Field} from '../ui/kit';
import {Actions,Choice} from '../strength/parts';
import {Avatar,Pixels} from './Community.web';
import {useSocialDraft} from './socialDraft';
import {community} from './communityApi';
import {prepareGroupImage} from './groupMedia';
import {trainingDatabase,useSession} from '../features/session';
import {timeline,tracks} from '../activity/repository';
import {repository} from '../strength/model';
type Post={id:string;at:string;sport:string;body:string|null;photo:boolean;mine:boolean;name:string;avatar:string|null;reacted:boolean};
type Comment={id:string;writer:string;at:string;body:string;name:string;mine:boolean};
const reasons={harassment:'Assédio',inappropriate:'Conteúdo inadequado',spam:'Spam',privacy:'Privacidade',other:'Outro'};
function Posts({owner,refresh}:{owner:string;refresh:number}){
 const [page,set]=useState<Post[]>([]),[error,fail]=useState(''),[busy,wait]=useState(false),[more,next]=useState(false),[preview,show]=useState(false);
 const [thread,open]=useState<string>(),[comments,setComments]=useState<Comment[]>([]),[commentMore,nextComments]=useState(false);
 const [image,setImage]=useState<{id:string;rgb:string;refresh:number}>();
 const [report,reportItem]=useState<{post:string;id?:string;writer?:string}>(),[reason,choose]=useState('');
 const {text:draft,photo,selection:sport,edit,prepare}=useSocialDraft(owner,'friends','post');
 const reply=useSocialDraft(owner,'friends','comment',thread);
 const select=(selection?:{id:string;type:string})=>edit({selection});
 const readToken=useRef(0),file=useRef<HTMLInputElement>(null),generation=useRef(0),posting=useRef(false);
 const invalidate=useCallback(()=>{generation.current++;readToken.current++},[]);
 const load=useCallback(async(cursor?:Post)=>{
  const token=++generation.current;fail('');
  if(!cursor){readToken.current++;open(undefined);setComments([]);setImage(undefined)}
  try{const items=await community<Post[]>(owner,'feed_list',cursor?{beforeAt:cursor.at,beforeId:cursor.id}:{});
   if(token!==generation.current)return;set(prev=>cursor?[...prev,...items.filter(x=>!prev.some(p=>p.id===x.id))]:items);next(items.length===20);
  }catch{if(token===generation.current){set([]);fail('Feed indisponível. Atualize para consultar o acesso.');}}
 },[owner]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return ()=>{clearTimeout(timer);invalidate()}},[load,refresh,invalidate]);
 async function readComments(post:string,cursor?:Comment){
  const ticket=++readToken.current;
  if(!cursor){open(undefined);setComments([])}
  try{const rows=await community<Comment[]>(owner,'feed_comments',{post,...(cursor?{beforeAt:cursor.at,beforeId:cursor.id}:{})});
  if(ticket!==readToken.current)return;
  open(post);setComments(prev=>cursor?[...prev,...rows]:rows);nextComments(rows.length===20)}
  catch{if(ticket!==readToken.current)return;fail('Comentários indisponíveis.');open(undefined);setComments([])}
 }
 async function action(command:string,payload:Record<string,unknown>,done?:()=>void){
  if(posting.current)return;posting.current=true;wait(true);fail('');
  try{await community(owner,'feed_'+command,payload);done?.();if(thread&&['comment','delete_comment'].includes(command))await readComments(thread);else await load()}
  catch{fail('Não foi possível confirmar. Atualize ou tente novamente.')}
  finally{posting.current=false;wait(false)}
 }
 function publish(){
  const attempt=prepare();
  if(!attempt)return;
  void action('publish',{nonce:attempt.nonce,sport:sport?.type??'Texto',body:draft,photo},()=>{attempt.confirm();show(false)});
 }
 function comment(post:string){
  const attempt=reply.prepare();
  if(post!==thread||!attempt)return;
  void action('comment',{post,nonce:attempt.nonce,body:reply.text},attempt.confirm);
 }
 const db=trainingDatabase();
 const activities=timeline(owner,repository(db,owner).journeyData().history,tracks(db,owner).history()).filter(a=>a.valid).slice(0,20);
 return <>
 <Card>
  <Body strong>Publicar para amigos aceitos</Body>
  {!preview?<>
   <Field label="Mensagem opcional" multiline maxLength={500} value={draft} onChangeText={text=>edit({text})}/>
   <Body>Modalidade opcional. Rotas, horários de treino, dados de saúde e notas privadas não são incluídos.</Body>
   <Choice label="Sem atividade" selected={!sport} onPress={()=>select(undefined)}/>
   {activities.map(a=><Choice key={a.id} label={a.type+' · '+new Date(a.ended).toLocaleDateString('pt-BR')} selected={sport?.id===a.id} onPress={()=>select({id:a.id,type:a.type})}/>)}
   <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Foto opcional para publicação" style={{display:'none'}} onChange={async e=>{
    const chosen=e.currentTarget.files?.[0];e.currentTarget.value='';if(!chosen)return;
    wait(true);try{edit({photo:await prepareGroupImage(chosen,240)})}catch{fail('Foto inválida.')}finally{wait(false)}
   }}/>
   <Button quiet label="Escolher foto opcional" disabled={busy} onPress={()=>file.current?.click()}/>
   {!!photo&&<><Pixels size={240} data={photo}/><Button quiet label="Remover foto" disabled={busy} onPress={()=>edit({photo:''})}/></>}
   <Button label="Revisar publicação" disabled={busy||!draft.trim()&&!sport&&!photo} onPress={()=>show(true)}/>
  </>:<>
   <Body strong>Prévia · somente amigos aceitos</Body>
   {!!sport&&<Body>{sport.type}</Body>}{!!draft&&<Body>{draft}</Body>}{!!photo&&<Pixels size={240} data={photo}/>}
   <Body>Confirme somente se quiser compartilhar esse conteúdo. Outras pessoas podem guardar uma cópia.</Body>
   <Button label="Confirmar publicação" disabled={busy} onPress={publish}/>
   <Button quiet label="Voltar à edição" disabled={busy} onPress={()=>show(false)}/>
  </>}
 </Card>
 {!!error&&<Body>{error}</Body>}
 <Button quiet label="Atualizar feed" disabled={busy} onPress={()=>void load()}/>
 {page.length===0&&!error&&<Body>Nenhuma publicação disponível.</Body>}
 {page.map(p=><Card key={p.id}>
  <Avatar data={p.avatar}/><Body strong>{p.name}</Body><Body>{new Date(p.at).toLocaleString('pt-BR')}</Body>
  {p.sport!=='Texto'&&<Body>{p.sport}</Body>}{p.body&&<Body>{p.body}</Body>}
  {p.photo&&(image?.id===p.id&&image.refresh===refresh?<Pixels size={240} data={image.rgb}/>:<Button quiet label="Ver foto" disabled={busy} onPress={async()=>{try{const result=await community<{rgb:string}>(owner,'feed_photo',{post:p.id});setImage({id:p.id,rgb:result.rgb,refresh})}catch{fail('Foto indisponível.')}}}/>)}
  {!p.mine&&<Button quiet label={p.reacted?'Remover reação':'Apoiar publicação'} disabled={busy} onPress={()=>void action('react',{post:p.id,active:!p.reacted,nonce:crypto.randomUUID()})}/>}
  <Button quiet label="Ver comentários" disabled={busy} onPress={()=>void readComments(p.id)}/>
  {thread===p.id&&<>
   {comments.map(c=><Card key={c.writer+c.id}><Body>{c.name} · {c.body}</Body>
    {(c.mine||p.mine)&&<Button quiet label="Remover comentário" disabled={busy} onPress={()=>void action('delete_comment',{post:p.id,id:c.id,writer:c.writer})}/>}
    {!c.mine&&<Button quiet label="Denunciar comentário" onPress={()=>{reportItem({post:p.id,id:c.id,writer:c.writer});choose('')}}/>}
   </Card>)}
   {commentMore&&<Button quiet label="Comentários anteriores" disabled={busy} onPress={()=>void readComments(p.id,comments.at(-1))}/>}
   {!p.mine&&<><Field label="Comentário" editable={!busy} value={reply.text} onChangeText={text=>reply.edit({text})} maxLength={200}/><Button label="Comentar" disabled={busy||!reply.text.trim()} onPress={()=>comment(p.id)}/></>}
  </>}
  {p.mine?<Button quiet label="Remover publicação" disabled={busy} onPress={()=>{if(window.confirm('Remover esta publicação do feed? Seu histórico privado permanece.'))void action('remove',{post:p.id})}}/>:<Button quiet label="Denunciar publicação" onPress={()=>{reportItem({post:p.id});choose('')}}/>}
 </Card>)}
 {more&&<Button quiet label="Publicações anteriores" disabled={busy} onPress={()=>void load(page.at(-1))}/>}
 {report&&<Card><Body strong>Motivo da denúncia</Body><Body>A denúncia fica disponível somente para revisão autorizada.</Body><Actions>{Object.entries(reasons).map(([key,label])=><Choice key={key} label={label} selected={reason===key} onPress={()=>choose(key)}/>)}</Actions>
 <Button label="Enviar denúncia" disabled={busy||!reason} onPress={()=>void action('report',{...report,reason},()=>reportItem(undefined))}/><Button quiet label="Cancelar denúncia" onPress={()=>reportItem(undefined)}/></Card>}
 </>;
}
export function FriendsFeed({owner,refresh}:{owner:string;refresh:number}){
 const {online,account}=useSession();
 if(!online || account?.id!==owner)return <Body>Sem conexão. O feed privado será consultado ao reconectar.</Body>;
 return <Posts key={owner} owner={owner} refresh={refresh}/>;
}
