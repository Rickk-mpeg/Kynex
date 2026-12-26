import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { getLinks, launchLink } from '../../../scripts/phone.mjs';
import { readFileSync } from 'node:fs';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const app = readJson('../app.json');
const pkg = readJson('../package.json');

test('the same SDK project targets both phones and keeps a consistent version', () => {
  assert.deepEqual(app.expo.platforms, ['android', 'ios', 'web']);
  assert.equal(app.expo.version, pkg.version);
  assert.equal(app.expo.ios.bundleIdentifier, app.expo.android.package);
  const plugins = Object.fromEntries(app.expo.plugins.filter(Array.isArray));
  assert.equal(plugins['expo-image-picker'].microphonePermission, false);
  assert.equal(plugins['expo-audio'].microphonePermission, false);
});

test('the launcher waits for Expo Go tunnel addresses and drops CLI parameters', () => {
  const info = { runtime: 'expo', url: 'exps://project.example.org?__expo_disable_fab=1' };
  assert.equal(launchLink(info, 'ios'), 'https://project.example.org/_expo/loading?platform=ios');
  assert.equal(launchLink({ ...info, runtime: 'custom' }, 'ios'), undefined);
  assert.equal(launchLink(info, 'web'), undefined);
  for (const url of ['exp://localhost:8081', 'exp://192.168.1.1', 'https://example.org', 'exp://test.local', 'exp://user@example.org']) {
    assert.equal(launchLink({ runtime: 'expo', url }, 'android'), undefined);
  }
});

test('local discovery uses only the read-only Expo endpoint and waits for both platforms', async (t) => {
  const phone = { runtime: 'expo', url: 'exp://tunnel.example.org' };
  const platforms = { ios: phone };
  const server = createServer((req, res) => {
    assert.equal(req.method, 'GET');
    assert.equal(req.url, '/_expo/open?runtime=expo');
    res.end(JSON.stringify({ platforms }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const { port } = server.address();
  assert.equal(await getLinks(port), undefined);
  platforms.android = phone;
  assert.deepEqual(await getLinks(port), {
    ios: 'https://tunnel.example.org/_expo/loading?platform=ios',
    android: 'https://tunnel.example.org/_expo/loading?platform=android',
  });
});
