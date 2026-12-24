import { spawn } from 'node:child_process';
import { createServer, isIP } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Ask Expo CLI for its live URL. A local address may appear until the tunnel connects.
export function launchLink(info, platform) {
  if (!['ios', 'android'].includes(platform) || info?.runtime !== 'expo') return;
  const match = /^exps?:\/\/([a-z0-9.-]+)\/?(?:\?[^#]*)?$/i.exec(info.url);
  if (!match) return;
  const host = match[1].toLowerCase();
  if (isIP(host) || !host.includes('.') || /\.(?:local|localhost|internal)$/.test(host)) return;
  return 'https://' + host + '/_expo/loading?platform=' + platform;
}

async function freePort() {
  for (let port = 8081; port <= 8090; port++) {
    const available = await new Promise((resolve) => {
      const socket = createServer();
      socket.once('error', () => resolve(false));
      socket.listen(port, () => socket.close(() => resolve(true)));
    });
    if (available) return port;
  }
  throw Error('Encerre o Metro anterior e execute npm run celular novamente.');
}

export async function getLinks(port) {
  const response = await fetch('http://127.0.0.1:' + port + '/_expo/open?runtime=expo', {
    signal: AbortSignal.timeout(3000),
    redirect: 'error',
  });
  if (!response.ok) return;
  const { platforms } = await response.json();
  const ios = launchLink(platforms?.ios, 'ios');
  const android = launchLink(platforms?.android, 'android');
  if (ios && android) return { ios, android };
}

async function start() {
  const port = await freePort();
  const cli = fileURLToPath(import.meta.resolve('expo/bin/cli'));
  const metro = spawn(
    process.execPath,
    [cli, 'start', '--go', '--tunnel', 'expo', '--port', String(port)],
    { cwd: new URL('../apps/mobile/', import.meta.url), stdio: 'inherit' },
  );
  const controller = new AbortController();
  metro.on('exit', (code) => {
    controller.abort();
    process.exitCode = code ?? 1;
  });
  for (let attempt = 0; attempt < 120; attempt++) {
    await delay(1000, undefined, { signal: controller.signal }).catch(() => {});
    if (controller.signal.aborted) return;
    const links = await getLinks(port).catch(() => undefined);
    if (!links) continue;
    console.log('\nKYNEX · Abra no navegador do celular e toque em Expo Go.');
    console.log('iPhone\n' + links.ios + '\nAndroid\n' + links.android);
    console.log('O link é temporário. Mantenha o Codespace ligado e não compartilhe o endereço.\n');
    return;
  }
  console.warn('Não consegui ler o endereço. Confira o túnel no Metro e a conta no Expo Go.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await start();
