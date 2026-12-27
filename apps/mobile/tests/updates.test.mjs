import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
test('waiting update leaves active workout, form and GPS untouched', async () => {
  const elements = [],
    active = { workout: true, unsaved: true, gps: true };
  const win = { addEventListener() {} };
  const reg = { waiting: {}, addEventListener() {} };
  const src = readFileSync(new URL('../public/updates.js', import.meta.url), 'utf8');
  vm.runInNewContext(src, {
    window: win,
    location: { hash: '' },
    navigator: { serviceWorker: { controller: {}, register: async () => reg } },
    document: {
      addEventListener() {},
      body: { append: (e) => elements.push(e) },
      getElementById: () => null,
      createElement: () => ({ style: {}, remove() {} }),
    },
    addEventListener() {},
    setInterval() {},
    active,
  });
  await new Promise((r) => setImmediate(r));
  assert.equal(elements.length, 1);
  elements[0].onclick();
  assert.deepEqual(active, { workout: true, unsaved: true, gps: true });
  assert.doesNotMatch(src, /reload\(|skipWaiting|location\.assign/);
  assert.doesNotMatch(
    readFileSync(new URL('../../../scripts/offline.js', import.meta.url), 'utf8'),
    /skipWaiting/,
  );
});
