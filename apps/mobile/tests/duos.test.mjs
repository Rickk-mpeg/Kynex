import assert from 'node:assert/strict';
import test from 'node:test';
import { duoStatus, groupPairs, untilBrasiliaMidnight } from '../src/social/duos.ts';

const friend = { id:'dupla', status:'accepted', duo:true, mine:null, theirs:null };
const detail = { mineProtected:false, theirsProtected:false, canNudge:true, muted:false };

test('separa duplas, convites e disponíveis, sem incluir amizade pendente ou bloqueada', () => {
  const pending = { ...friend, duo:false, asked:'sent' };
  const received = { ...pending, asked:'received' };
  const available = { ...pending, asked:null };
  assert.deepEqual(groupPairs([friend, pending, received, available,
    {...friend, status:'pending'}, {...available, status:'blocked'}]),
    {active:[friend], sent:[pending], received:[received], available:[available]});
});

test('duplas informam apenas confirmações verificadas e nunca pressupõem falta de atividade', () => {
  assert.equal(duoStatus(friend).combined,'Sem confirmações hoje');
  assert.equal(duoStatus({...friend,mine:true}).combined,'Só você confirmou');
  assert.equal(duoStatus({...friend,theirs:true}).combined,'Só seu amigo confirmou');
  assert.equal(duoStatus({...friend,mine:true,theirs:true}).combined,'Dupla acesa hoje');
  const rest = duoStatus(friend,{...detail,theirsProtected:true});
  assert.equal(rest.theirs,'dia protegido');
  assert.equal(rest.combined,'Dia com proteção');
  assert.equal(duoStatus({...friend,mine:true},{...detail,mineProtected:true}).mine,'atividade confirmada');
});

test('toque depende da autorização atual, da dupla ativa e do estado do destinatário', () => {
  assert.equal(duoStatus(friend,detail).canNudge,true);
  assert.equal(duoStatus(friend).canNudge,false);
  for (const pair of [{...friend,duo:false},{...friend,status:'blocked'},{...friend,theirs:true}])
    assert.equal(duoStatus(pair,detail).canNudge,false);
  for (const prop of [{theirsProtected:true},{canNudge:false},{mineProtected:true}])
    assert.equal(duoStatus(friend,{...detail,...prop}).canNudge,false);
});

test('virada do dia da dupla segue Brasília, independente do relógio civil do aparelho', () => {
  assert.equal(untilBrasiliaMidnight(new Date('2026-12-29T02:59:59.500Z')), 1500);
  assert.equal(untilBrasiliaMidnight(new Date('2026-12-29T03:00:00.000Z')), 86401000);
});
