// Integração com Supabase Auth, PostgREST e Mailpit locais. Sem chave de serviço.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { admitLocalAccount } from './localAdmission.mjs';
import { setTimeout as pause } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';
import { callback, parseCallback, validConfig } from '../src/data/protocol.ts';

const api = 'http://127.0.0.1:54321';
const mail = 'http://127.0.0.1:54324/api/v1';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!key || !validConfig(api, key, true)) throw Error('Falta a chave pública local.');
async function ok(promise) {
  const { data, error } = await promise;
  if (error) throw Error(error.code ?? 'Falha de autenticação');
  return data;
}
async function session() {
  const client = createClient(api, key, {
    auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const name = 'qa_' + randomUUID().slice(0, 8);
  const email = name + '@example.com';
  const password = randomUUID();
  await ok(client.auth.signUp({ email, password, options: { emailRedirectTo: callback } }));
  for (let i = 0; i < 25; i++) {
    await pause(400);
    const inbox = await (await fetch(mail + '/messages')).json();
    const item = inbox.messages.find(m => m.To.some(t => t.Address === email));
    if (!item) continue;
    const { HTML } = await (await fetch(mail + '/message/' + item.ID)).json();
    const link = new URL(HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
    if (!['localhost', '127.0.0.1'].includes(link.hostname) || link.port !== '54321' ||
      link.protocol !== 'http:' || link.pathname !== '/auth/v1/verify') throw Error('Destino não local.');
    link.hostname = '127.0.0.1';
    const response = await fetch(link, { redirect: 'manual' });
    const params = parseCallback(response.headers.get('location') ?? '');
    assert.ok(params);
    const { user } = await ok(client.auth.exchangeCodeForSession(params.code, { flowId: params.flowId }));
    assert.equal(user.email, email);
    admitLocalAccount(user.id);
    const rpc = (fn, args) => ok(client.rpc(fn, args));
    const call = (fn, action, payload = {}) => rpc(fn, { action, payload });
    const social = (action, peer, value, nonce) => rpc('account_social', { action, peer, value, nonce });
    const prefs = (action, payload) => call('community_api', action, payload);
    await rpc('account_identity', { op: 'connect', candidate: name });
    await prefs('save_preferences', { ...await prefs('preferences'), configured: true,
      nudges: true, quietStart: '00:00', quietEnd: '00:00' });
    return { client, name, owner: user.id, social, call, rpc, prefs };
  }
  throw Error('Confirmação não chegou ao Mailpit local.');
}
async function denied(promise) {
  const { data, error } = await promise;
  assert.equal(data, null);
  assert.equal(error?.code, 'P0001');
}
async function training(actor) {
  const ended = Date.now(), id = randomUUID();
  const summary = JSON.stringify({ id, started: ended - 61000, ended, sport: 'Caminhada',
    status: 'review', elapsed: 61000, pointCount: 5, meters: 65 });
  const changes = [{ kind: 'tracks', key: JSON.stringify([id]), base: 0, body: { id, summary } }];
  for (let i = 0; i < 2; i++) {
    const result = await actor.rpc('cloud_exchange', { expected: actor.owner, after_rev: 0, changes,
      include_photos: false, include_routes: false });
    assert.equal(result.accepted.length, 1);
    assert.equal(result.page.length, 1);
  }
}
const [a, b] = await Promise.all([session(), session()]);
try {
  assert.notEqual(a.owner, b.owner);
  const code = (await a.social('directory', undefined, 'yes')).me.code;
  const pair = (await b.social('request', code)).friends[0].id;
  await a.social('accept', pair);
  await a.social('propose', pair);
  await b.social('agree', pair);
  const blockedNudge = () => denied(a.client.rpc('community_api', { action: 'nudge', payload: { pair } }));
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).format();
  if (!['Sat', 'Sun'].includes(weekday)) {
    await a.prefs('nudge', { pair });
    assert.ok((await b.prefs('notifications')).some(n => n.kind === 'nudge'));
    console.log('Toque aceito em dia útil.');
  }
  await blockedNudge();
  await training(a);
  await training(b);
  await blockedNudge();
  const status = (await a.social('state')).friends[0];
  assert.ok(status.mine && status.theirs && status.days === 1);
  assert.equal((await b.prefs('duos'))[pair].best, 1);
  await denied(b.client.rpc('cloud_exchange', { expected: a.owner, after_rev: 0, changes: [] }));
  await a.social('send', pair, 'Mensagem de teste', randomUUID());
  assert.ok((await b.prefs('notifications')).some(n => n.kind === 'message'));
  const received = (await b.social('state', pair)).messages.at(-1);
  assert.ok(received && !received.mine);
  const complaint = { pair, id: received.id, reason: 'privacy' };
  await denied(a.client.rpc('community_api', { action: 'message_report', payload: complaint }));
  await b.prefs('message_report', complaint);
  await b.prefs('message_report', complaint);
  const group = (await a.call('group_api', 'group_create', { name: 'Grupo de QA', nonce: randomUUID() })).id;
  const noChat = () => denied(b.client.rpc('group_content', { action: 'chat', payload: { group } }));
  await noChat();
  await a.call('group_api', 'group_invite', { group, username: b.name });
  const invite = (await b.call('group_api', 'group_list')).invites[0].id;
  await b.call('group_api', 'group_accept', { invite });
  const photo = 'A'.repeat(230400);
  const message = { group, nonce: randomUUID(), body: 'Teste', photo };
  const { id } = await a.call('group_content', 'send', message);
  await a.call('group_content', 'send', message);
  assert.equal((await b.call('group_content', 'chat', { group })).length, 1);
  assert.equal((await b.call('group_content', 'photo', { group, id })).rgb.length, photo.length);
  const post = (await a.call('group_content', 'post', { group, nonce: randomUUID(), body: 'Grupo' })).id;
  await b.call('group_content', 'react', { group, id: post, active: true });
  await b.call('group_content', 'comment', { group, id: post, nonce: randomUUID(), body: 'Olá' });
  assert.equal((await a.call('group_content', 'feed', { group }))[0].reactionCount, 1);
  assert.equal((await b.call('friends_feed', 'list')).length, 0);
  await a.call('friends_feed', 'publish', { nonce: randomUUID(), body: 'Amigos' });
  assert.equal((await b.call('friends_feed', 'list'))[0].body, 'Amigos');
  const event = await a.call('group_events', 'event_create', { group, nonce: randomUUID(), title: 'Conversa',
    zone: 'UTC', local: new Date(Date.now() + 86400000).toISOString().slice(0, 16), duration: 30 });
  await b.call('group_events', 'event_answer', { group, id: event.id, answer: 'going' });
  assert.equal((await a.call('group_events', 'event_list', { group }))[0].going, 1);
  await b.call('group_api', 'group_leave', { group });
  await noChat();
  await denied(b.client.rpc('group_content', { action: 'photo', payload: { group, id } }));
  await a.social('block', pair);
  assert.equal((await b.call('friends_feed', 'list')).length, 0);
  await blockedNudge();
  console.log('Duas sessões locais confirmadas. Ofensiva, amizade, grupo, mídia, feeds, avisos, agenda e isolamento aprovados.');
} finally {
  await Promise.all([a, b].map(actor => ok(actor.client.auth.signOut({ scope: 'local' }))));
}
