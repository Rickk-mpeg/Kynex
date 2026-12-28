import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decodePrefs,initialPreferences,prefKey,quiet,validPrefs} from '../src/journey/preferences.ts';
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
