import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, readdirSync, cpSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../apps/mobile/', import.meta.url)));
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const build = (
  process.env.EXPO_PUBLIC_BUILD_ID ||
  execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
).slice(0, 12);
if (!/^[a-f0-9]{7,12}$/.test(build)) throw Error('Build inválido');
process.env.EXPO_PUBLIC_BUILD_ID = build;
if (!process.argv.includes('--package-only')) {
  execFileSync(
    process.execPath,
    ['../../node_modules/expo/bin/cli', 'export', '-p', 'web', '--max-workers', '3'],
    {
      stdio: 'inherit',
      env: { ...process.env, EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1', CI: '1' },
    },
  );
}
cpSync('public', 'dist', { recursive: true });
copyFileSync('../../node_modules/sql.js/dist/sql-wasm-inline.js', 'dist/kynex-sql.js');
copyFileSync('../../node_modules/sql.js/LICENSE', 'dist/sql-license.txt');
copyFileSync('assets/sounds/rest-end.wav', 'dist/rest-end.wav');
process.chdir('dist');
writeFileSync('release.json', JSON.stringify({ version, build }));
const html = readFileSync('index.html', 'utf8')
  .replace(
    '<head>',
    `<head>
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="kynex-build" content="${version} ${build}">`,
  )
  .replace('lang="en"', 'lang="pt-BR"')
  .replace(
    'You need to enable JavaScript to run this app.',
    'Ative o JavaScript para abrir a KYNEX.',
  );
if (!html.includes('/kynex-sql.js'))
  writeFileSync(
    'index.html',
    html.replace(
      '</head>',
      `
<meta name="theme-color" content="#6938CD">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-180.png">
<meta name="referrer" content="no-referrer">
<meta name="kynex-build" content="${version}+${build}">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; worker-src 'self' blob:">
<script src="/kynex-sql.js"></script>
<script defer src="/boot.js"></script>
</head>`,
    ),
  );
const files = readdirSync('.', { recursive: true, withFileTypes: true })
  .filter(
    (e) => e.isFile() && !['sw.js', 'metadata.json'].includes(e.name) && !e.name.endsWith('.html'),
  )
  .map((e) => '/' + (e.parentPath === '.' ? '' : e.parentPath.replace(/^\.\//, '') + '/') + e.name)
  .sort();
// Static hosts do not all rewrite client-side routes to the app shell.
for (const route of [
  'conta',
  'atividades',
  'agenda',
  'personal',
  'social',
  'loja',
  'perfil',
  'recuperacao',
  'progressao',
  'ofensiva',
]) {
  mkdirSync(route, { recursive: true });
  copyFileSync('index.html', route + '/index.html');
}
const hash = createHash('sha256').update(readFileSync('index.html'));
for (const file of files) hash.update(file).update(readFileSync('.' + file));
const worker = readFileSync('../../../scripts/offline.js', 'utf8');
writeFileSync(
  'sw.js',
  'const CACHE="kynex-' +
    hash.update(worker).digest('hex').slice(0, 16) +
    '",FILES=' +
    JSON.stringify(['/', ...files]) +
    ';\n' +
    worker,
);
console.log(files.length, 'arquivos para uso offline');
