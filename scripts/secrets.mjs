import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
let bad = 0;
for (const path of paths) {
  const data = readFileSync(path);
  if (data.includes(0)) continue;
  const file = data.toString();
  const leaked =
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|sb_secret_[a-zA-Z0-9_-]{15,}|gh[pousr]_[A-Za-z0-9]{28,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}/.test(
      file,
    );
  const jwt = [...file.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)].some((m) =>
    Buffer.from(m[1], 'base64url').toString().includes('service_role'),
  );
  if (leaked || jwt || /(^|\/)\.env(\.(local|production|development))?$/.test(path)) {
    console.error('Revisar arquivo', path);
    bad++;
  }
}
if (bad) process.exitCode = 1;
else console.log(paths.length, 'arquivos verificados');
