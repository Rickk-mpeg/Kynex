import { remote } from '../data/remote';
import { accountScope } from './identity';

export async function community<T>(owner:string, action:string, payload:Record<string,unknown> = {}):Promise<T>{
  if(!owner || owner!==accountScope())throw Error('Entre com a conta KYNEX.');
  const client=remote();
  const session=(await client.auth.getSession()).data.session;
  if(!session?.access_token || session.user.id!==owner || accountScope()!==owner)throw Error('Entre novamente.');
  // Fixar a sessão conferida para evitar troca de conta durante o envio.
  const {data,error}=await client.rpc(action.startsWith('feed_')?'friends_feed':action.startsWith('content_')?'group_content':action.startsWith('event_')?'group_events':action.startsWith('group_')?'group_api':'community_api',{ action:action.startsWith('feed_')?action.slice(5):action.startsWith('content_')?action.slice(8):action, payload })
    .setHeader('Authorization', 'Bearer ' + session.access_token);
  if(accountScope()!==owner || error || data===null)throw Error('Não foi possível confirmar. Atualize e tente novamente.');
  return data as T;
}
