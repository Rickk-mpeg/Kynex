import { clearSocialDrafts } from './socialDraft.ts';
// Local-only users keep their existing browser key. Authenticated accounts have independent sessions.
let scope = '';
export function socialOwner(owner?: string) {
  const next = owner && owner !== 'demo-local' ? '.' + owner : '';
  if (scope !== next) { scope = next; clearSocialDrafts(); }
}
export const accountScope=()=>scope.slice(1);
export const socialKey = () => 'kynex.social.session.v1' + scope;
