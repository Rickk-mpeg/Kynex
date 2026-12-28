import { remote } from '../data/remote';
import { accountScope } from './identity';

export async function community<T>(owner:string, action:string, payload:Record<string,unknown> = {}):Promise<T>{
  if(!owner || owner!==accountScope())throw Error('Entre com a conta KYNEX.');
  const client=remote();
  const session=(await client.auth.getSession()).data.session;
  if(session?.user.id!==owner || accountScope()!==owner)throw Error('Entre novamente.');
  const {data,error}=await client.rpc(action.startsWith('group_')?'group_api':'community_api',{ action, payload });
  if(accountScope()!==owner || error || data===null)throw Error('Não foi possível confirmar. Atualize e tente novamente.');
  return data as T;
}
