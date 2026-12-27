// Local-only users keep their existing browser key. Authenticated accounts have independent sessions.
let scope = '';
export function socialOwner(owner?: string) {
  scope = owner && owner !== 'demo-local' ? '.' + owner : '';
}
export const accountScope=()=>scope.slice(1);
export const socialKey = () => 'kynex.social.session.v1' + scope;
