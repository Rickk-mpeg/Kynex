import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
const secret =
  /sb_secret_[A-Za-z0-9_-]{15,}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|github_pat_[a-zA-Z0-9_]{25,}|gh[pousr]_[a-zA-Z0-9]{30,}|eyJ[a-zA-Z0-9_-]{12,}\.[a-zA-Z0-9_-]{12,}\.[a-zA-Z0-9_-]{20,}/;
for (const f of files)
  if (secret.test(readFileSync(f, 'utf8'))) throw Error('Revisar arquivo: ' + f);
if (process.argv.includes('--source')) process.exit(0);
const root = 'apps/mobile/dist';
const read = (path) => readFileSync(root + path, 'utf8');
const version = JSON.parse(read('/version.json'));
const expected = execFileSync('git', ['rev-parse', '--short=12', 'HEAD^{tree}'], {
  encoding: 'utf8',
}).trim();
assert.equal(version.build, expected);
const worker = read('/sw.js');
const paths = JSON.parse(worker.match(/FILES=(\[.*?\]);/)[1]);
assert.ok(paths.includes('/version.json') && paths.includes('/updates.js') && paths.includes('/'));
for (const f of paths) {
  const path = f === '/' ? '/index.html' : f;
  assert.ok(existsSync(root + path), path);
  if (path.endsWith('.js')) assert.ok(!secret.test(read(path)), path);
}
assert.ok(read('/index.html').includes(version.build));
assert.ok(paths.some((f) => f.endsWith('.js') && read(f).includes(version.build)));
if (process.argv.includes('--live')) {
  const origin = 'https://kynex-04.snowypause64.chatgpt.site';
  for (const path of ['/version.json', '/sw.js', '/', '/conta/']) {
    const result = await fetch(origin + path, { cache: 'no-store' });
    assert.equal(result.status, 200);
    assert.equal(await result.text(), read(path.endsWith('/') ? path + 'index.html' : path));
  }
}
console.log('Release checks passed', version, paths.length);
