import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { releaseChannel, verifyHomologation } from './homologation-gate.mjs';
const mobile = 'apps/mobile';
const read = (name) => readFileSync(mobile + '/dist' + name, 'utf8');
const { version, build } = JSON.parse(read('/release.json'));
const sha =
  process.env.EXPO_PUBLIC_BUILD_ID ||
  execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(build, sha.slice(0, 12));
assert.equal(version, JSON.parse(readFileSync(mobile + '/package.json')).version);
assert.equal(version, JSON.parse(readFileSync(mobile + '/app.json')).expo.version);
const files = JSON.parse(read('/sw.js').match(/FILES=(\[.*?\]);/)[1]);
const html = read('/index.html');
assert.ok(html.split("</head>")[0].includes('<meta name="google-site-verification" content="436f1ga61i01shyNvUHcEwXgBCZH4eQz_rq4iJ7rZog" />'));
assert.ok(html.includes('content="' + version + '+' + build + '"'));
assert.equal(read('/conta/index.html'), html);
assert.equal(read('/social/index.html'), html);
assert.equal(read('/ofensiva-amigos/index.html'), html);
assert.equal(read('/notificacoes/index.html'), html);
assert.equal(read('/configuracoes/index.html'), html);
assert.equal(new Set(files).size, files.length);
for (const path of ['/', '/release.json', '/boot.js', '/kynex-sql.js'])
  assert.ok(files.includes(path));
let hasBuild = false;
for (const path of files) {
  assert.match(path, /^\/(?!\/)[^?#]*$/);
  const file = read(path.endsWith('/') ? path + 'index.html' : path);
  assert.ok(file.length, path);
  if (path.endsWith('.js')) {
    assert.doesNotMatch(
      file,
      /sb_secret_[a-zA-Z0-9_-]{15,}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{28,}/,
    );
    if (file.includes(build)) hasBuild = true;
  }
}
assert.ok(hasBuild);
console.log('Versão, rotas e cache validados', version, build, files.length);

for (const [route, title] of [['privacidade','Política de Privacidade'],['termos','Termos de Uso']]) {
  const doc = read('/' + route + '/index.html');
  assert.ok(files.includes('/' + route + '/'));
  assert.ok(doc.includes('<h1>' + title + '</h1>'));
  assert.ok(doc.includes('mailto:kynex.app@gmail.com'));
  assert.doesNotMatch(doc, /<script|kynex-sql/);
}

// Institutional pages are public, separately indexed and never replaced by the app shell.
const base = 'https://kynex.hcordeirobrito.workers.dev';
const publicRoutes = ['apresentacao', 'privacidade', 'termos', 'suporte', 'status'];
assert.ok(html.includes('name="robots" content="noindex, follow"'));
assert.ok(html.includes('rel="canonical" href="' + base + '/apresentacao/"'));
assert.ok(html.includes('property="og:image" content="' + base + '/icon-512.png"'));
assert.ok(read('/robots.txt').includes('Sitemap: ' + base + '/sitemap.xml'));
const sitemap = read('/sitemap.xml');
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x => x[1]), publicRoutes.map(x => base + '/' + x + '/'));
for (const route of publicRoutes) {
  const path = '/' + route + '/';
  const doc = read(path + 'index.html');
  assert.ok(files.includes(path), 'cache: ' + path);
  assert.ok(doc.includes('rel="canonical" href="' + base + path + '"'));
  assert.ok(doc.includes('property="og:url" content="' + base + path + '"'));
  assert.ok(doc.includes('name="description"'));
  assert.ok(doc.includes('/privacidade/') && doc.includes('/termos/'));
  assert.doesNotMatch(doc, /kynex-sql|name="robots" content="noindex/);
}
for (const path of ['/institucional.css', '/status.js', '/robots.txt', '/sitemap.xml']) assert.ok(files.includes(path));
assert.ok(read('/status/index.html').includes('src="/status.js"'));

const pending = ['privacidade', 'termos'].some(route =>
  read('/' + route + '/index.html').includes('data-policy-review="pending"'));
const channel = releaseChannel({ version, env: process.env, pending });
if (channel === 'restricted') await verifyHomologation({ env: process.env });
console.log('Canal da validação:', channel);
