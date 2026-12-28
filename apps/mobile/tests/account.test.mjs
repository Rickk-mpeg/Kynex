import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountMethods, cachedAccount, canOfferPhoto, portrait } from '../src/data/account.ts';
test('Apenas foto da identidade Google por HTTPS e sem credenciais', () => {
  const picture = 'https://lh3.googleusercontent.com/a/photo';
  const get = url => accountMethods([{provider:'email'},{provider:'google',identity_data:{picture:url}}]);
  assert.deepEqual(get(picture), { google:true,email:true,photo:picture });
  assert.equal(accountMethods([{provider:'email',identity_data:{picture}}]).photo, '');
  for (const url of ['file:///tmp/photo','https://lh3.googleusercontent.com.example.org/test','https://x@lh3.googleusercontent.com/a','bad'])
    assert.equal(get(url).photo, '');
  assert.equal(canOfferPhoto(picture,'',null), true);
  assert.equal(canOfferPhoto(picture,'custom',null), false);
  assert.equal(canOfferPhoto(picture,'','skip'), false);
});
test('Cache de conta não atravessa sessões e ignora avatar corrompido', () => {
  const data = 'A'.repeat(9216);
  const stored = JSON.stringify({owner:'a',handle:'alpha',portrait:data,connected:true});
  assert.equal(cachedAccount('a',stored).portrait,data);
  assert.equal(cachedAccount('b',stored).handle,'');
  assert.equal(cachedAccount('b',stored).portrait,'');
  assert.equal(cachedAccount('a','{').connected,false);
  assert.equal(portrait(data+'!'),'');
  assert.equal(portrait(data.slice(0,75)+'\n'+data.slice(75)),data);
});
