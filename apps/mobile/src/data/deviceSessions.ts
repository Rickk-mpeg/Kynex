// Use the authenticated user's verified JWT explicitly. Never use a service-role
// key or a local user ID alone to revoke sessions. The SDK's signOut implementation
// uses the same /logout endpoint through admin.signOut(jwt, scope).
type SessionPort = {
  getSession(): Promise<{ data: { session: { access_token: string } | null }; error: unknown }>;
  getUser(jwt: string): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
  admin: { signOut(jwt: string, scope: 'others'): Promise<{ error: unknown }> };
};
export async function revokeOtherSessions(auth: SessionPort, owner: string) {
  if (!owner) throw new Error('invalid_session');
  const { data, error } = await auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error('invalid_session');
  const verified = await auth.getUser(token);
  if (verified.error || verified.data.user?.id !== owner) throw new Error('invalid_session');
  // Bind the request to the same verified token even if another browser tab
  // changes the stored session during the request.
  const result = await auth.admin.signOut(token, 'others');
  if (result.error) throw result.error;
}
