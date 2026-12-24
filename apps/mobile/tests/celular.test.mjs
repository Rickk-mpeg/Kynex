import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const linux = { skip: process.platform !== 'linux' };
const source = new URL('../../../scripts/celular.sh', import.meta.url);

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'kynex-launcher-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'apps/mobile', 'node_modules/.bin', 'bin']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  const write = (path, data, mode = 0o644) => writeFileSync(join(root, path), data, { mode });
  const read = (path) => readFileSync(join(root, path), 'utf8');
  execFileSync('git', ['init', '-q', root]);
  copyFileSync(source, join(root, 'scripts/celular.sh'));
  for (const path of ['package.json', 'package-lock.json', 'apps/mobile/package.json']) write(path, '{}\n');
  write('apps/mobile/user.sqlite', 'preserve user data');
  write('node_modules/.bin/expo', '#!/bin/bash\nexit 0\n', 0o755);
  write('bin/npm', `#!/bin/bash
cd "$FIXTURE"
if [ "$1" = ls ]; then
  test -f healthy
  exit $?
fi
[ "$1" = ci ] || exit 99
echo ci >> installs
if [ "$MODE" = other ]; then
  echo 'npm error code ENOSPC' >&2; exit 1
fi
if [ "$MODE" = always ] || { [ "$MODE" = once ] && [ "$(wc -l < installs)" -eq 1 ]; }; then
  echo 'npm error code ENOTEMPTY' >&2; exit 1
fi
if [ "$MODE" = broken ]; then exit 0; fi
if [ "$MODE" = hold ]; then
  while [ ! -f release_install ]; do sleep 0.05; done
fi
touch healthy
`, 0o755);
  write('scripts/phone.mjs', `
import { appendFileSync, existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
appendFileSync(process.env.FIXTURE + '/launches', 'started\\n');
if (process.env.HOLD === 'yes') {
  while (!existsSync(process.env.FIXTURE + '/release')) await delay(20);
}
`);
  const env = (mode = 'ok', hold = 'no') => ({
    ...process.env, PATH: join(root, 'bin') + ':' + process.env.PATH,
    FIXTURE: root, MODE: mode, HOLD: hold,
  });
  const launch = (mode) => run('bash', ['scripts/celular.sh'], { cwd: root, env: env(mode), timeout: 15000 });
  const count = (path) => existsSync(join(root, path)) ? read(path).trim().split('\n').length : 0;
  return { root, write, read, env, launch, count };
}

test('ENOTEMPTY is retried once; later launches reuse a verified install', linux, async (t) => {
  const f = fixture(t);
  const { stdout } = await f.launch('once');
  assert.match(stdout, /ENOTEMPTY/);
  assert.equal(f.count('installs'), 2);
  assert.equal(f.count('launches'), 1);
  await f.launch();
  assert.equal(f.count('installs'), 2);
  assert.equal(f.count('launches'), 2);
  f.write('package-lock.json', '{"changed":true}\n');
  await f.launch();
  assert.equal(f.count('installs'), 3);
  rmSync(join(f.root, 'healthy'));
  await f.launch();
  assert.equal(f.count('installs'), 4);
  assert.equal(f.read('apps/mobile/user.sqlite'), 'preserve user data');
});

test('repeated ENOTEMPTY stops after two attempts and permits a later launch', linux, async (t) => {
  const f = fixture(t);
  await assert.rejects(f.launch('always'), /Não foi possível concluir a instalação/);
  assert.equal(f.count('installs'), 2);
  assert.equal(f.count('launches'), 0);
  await f.launch();
  assert.equal(f.count('installs'), 3);
  assert.equal(f.count('launches'), 1);
});

test('unrelated npm failures are not retried; incomplete successful installs never launch', linux, async (t) => {
  const f = fixture(t);
  await assert.rejects(f.launch('other'), /Não foi possível instalar/);
  assert.equal(f.count('installs'), 1);
  await assert.rejects(f.launch('broken'), /dependências ainda estão incompletas/);
  assert.equal(f.count('installs'), 2);
  assert.equal(f.count('launches'), 0);
  assert.equal(existsSync(join(f.root, '.git/kynex-celular-dependencies')), false);
});

test('a concurrent launcher cannot install or start another Metro until the first exits', linux, async (t) => {
  const f = fixture(t);
  const child = spawn('bash', ['scripts/celular.sh'], { cwd: f.root, env: f.env('ok', 'yes'), stdio: 'ignore' });
  const exited = once(child, 'exit');
  try {
    for (let i = 0; i < 200 && !f.count('launches'); i++) await delay(20);
    assert.equal(f.count('launches'), 1);
    await assert.rejects(f.launch(), /já está iniciando ou rodando/);
    assert.equal(f.count('installs'), 1);
    assert.equal(f.count('launches'), 1);
  } finally {
    f.write('release', '');
    await exited;
  }
  await f.launch();
  assert.equal(f.count('launches'), 2);
  assert.equal(f.count('installs'), 1);
});

test('a manual npm ci in the same checkout is left alone', linux, async (t) => {
  const f = fixture(t);
  const child = spawn(process.execPath, ['-e', "process.title='npm ci'; console.log('ready'); setInterval(() => {}, 1000)"], {
    cwd: f.root, stdio: ['ignore', 'pipe', 'ignore'],
  });
  const exited = once(child, 'exit');
  try {
    await once(child.stdout, 'data');
    await assert.rejects(f.launch(), /Já existe uma instalação npm/);
    assert.equal(f.count('installs'), 0);
    assert.equal(f.count('launches'), 0);
    assert.equal(child.exitCode, null);
  } finally {
    child.kill();
    await exited;
  }
  await f.launch();
  assert.equal(f.count('launches'), 1);
});

test('the lock is already held during dependency installation', linux, async (t) => {
  const f = fixture(t);
  const child = spawn('bash', ['scripts/celular.sh'], { cwd: f.root, env: f.env('hold'), stdio: 'ignore' });
  const exited = once(child, 'exit');
  try {
    for (let i = 0; i < 200 && !f.count('installs'); i++) await delay(20);
    assert.equal(f.count('installs'), 1);
    assert.equal(f.count('launches'), 0);
    await assert.rejects(f.launch(), /já está iniciando ou rodando/);
    assert.equal(f.count('installs'), 1);
  } finally {
    f.write('release_install', '');
    await exited;
  }
  assert.equal(f.count('launches'), 1);
});
