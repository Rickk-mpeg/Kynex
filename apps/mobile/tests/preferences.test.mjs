import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decodePrefs,initialPreferences,prefKey,quiet,reminderDue,validPrefs} from '../src/journey/preferences.ts';
test('ofensiva: configuração local separada por conta, consentimento desativado por padrão',()=>{
  assert.notEqual(prefKey('a'),prefKey('b'));
  assert.equal(initialPreferences.nudges,false);
  assert.equal(initialPreferences.reminder,false);
  assert.equal(initialPreferences.visible,false);
  assert.deepEqual(decodePrefs('broken'),{value:initialPreferences,pending:false});
  const value={...initialPreferences,configured:true,nudges:true};
  assert.deepEqual(decodePrefs(JSON.stringify({value,pending:true})),{value,pending:true});
});
test('ofensiva: hora válida e silêncio que cruza meia-noite',()=>{
  assert.equal(validPrefs({...initialPreferences,time:'24:00'}),false);
  assert.equal(validPrefs({...initialPreferences,time:['18:00']}),false);
  assert.equal(validPrefs({...initialPreferences,disabled:['unrecognized']}),false);
  assert.equal(quiet(initialPreferences,'22:00'),true);
  assert.equal(quiet(initialPreferences,'07:59'),true);
  assert.equal(quiet(initialPreferences,'08:00'),false);
  assert.equal(quiet({...initialPreferences,quietStart:'08:00',quietEnd:'08:00'},'08:00'),false);
});

test('lembrete só aparece por escolha explícita, no horário de Brasília e fora do descanso',()=>{
  const now=Date.parse('2026-12-29T21:00:00Z');
  const configured={...initialPreferences,configured:true,reminder:true,time:'18:00'};
  assert.equal(reminderDue(initialPreferences,now,false),false);
  assert.equal(reminderDue({...configured,configured:false},now,false),false);
  assert.equal(reminderDue(configured,now,false),true);
  assert.equal(reminderDue(configured,now,true),false);
  assert.equal(reminderDue({...configured,quietStart:'17:00',quietEnd:'20:00'},now,false),false);
  assert.equal(reminderDue(configured,now+60_000,false),false);
});
