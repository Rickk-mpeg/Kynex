import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:4173';
const button = (page, name) => page.getByRole('button', { name, exact: true });

// The static candidate used here must be built without Supabase configuration.
async function localProfile(page, name) {
  await page.goto('/');
  await expect(page.getByLabel('Nome de exibição')).toBeVisible();
  await expect(button(page, 'Começar')).toBeDisabled();
  await page.getByLabel('Nome de exibição').fill(name);
  await button(page, 'Começar').click();
  await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
  const skip = button(page, 'Pular e configurar depois');
  await expect(skip).toBeVisible();
  await skip.click();
}
async function installed(page) {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
async function activities(page) {
  await page.goto('/atividades/');
  await expect(page.getByRole('heading', { name: 'Atividades' })).toBeVisible();
}

async function onlyLocal(context) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin || ['data:', 'blob:'].includes(url.protocol)
      ? route.continue() : route.abort('blockedbyclient');
  });
}
test.beforeEach(async ({ context }) => { await onlyLocal(context); });

test('public legal routes, manifest and release metadata', async ({ page, request }) => {
  const release = await (await request.get('/release.json')).json();
  expect(release.build).toMatch(/^[a-f0-9]{7,12}$/);
  expect(release.version).toMatch(/^\d+\.\d+\.\d+/);
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('/');
  expect(manifest.icons.length).toBeGreaterThan(0);
  await page.goto('/privacidade/');
  await expect(page.getByRole('heading', { name: 'Política de Privacidade', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Seus direitos e escolhas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Proteção de crianças e adolescentes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'kynex.app@gmail.com' }).first()).toHaveAttribute('href', 'mailto:kynex.app@gmail.com');
  await page.goto('/termos/');
  await expect(page.getByRole('heading', { name: 'Termos de Uso', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Moderação' })).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade/');
  const html = await (await request.get('/')).text();
  expect(html.split('</head>')[0]).toContain('name="google-site-verification" content="436f1ga61i01shyNvUHcEwXgBCZH4eQz_rq4iJ7rZog"');
  expect(html.split('</head>')[0]).toContain('content="' + release.version + '+' + release.build + '"');
  expect((await request.get('/nao-existe-qa/')).status()).toBe(404);
});

test('create a synthetic template, keep it offline and reconnect', async ({ page, context, browser }) => {
  await localProfile(page, 'Pessoa QA A');
  await installed(page);
  await activities(page);
  await button(page, 'Criar ficha').click();
  await expect(button(page, 'Salvar ficha')).toBeDisabled();
  await page.getByLabel('Nome da ficha').fill('Ficha QA isolada');
  await button(page, '+ Adicionar exercício').click();
  await page.getByLabel('Buscar exercício').fill('sem-resultado-qa-123');
  await expect(page.getByText('Nenhum exercício encontrado.')).toBeVisible();
  await page.getByLabel('Buscar exercício').fill('Supino reto');
  await button(page, 'Adicionar Supino reto').click();
  await button(page, 'Salvar ficha').click();
  await expect(page.getByText('Ficha QA isolada', { exact: true })).toBeVisible();
  // Reload before the offline test to prove IndexedDB persistence, not React state.
  await activities(page);
  await expect(page.getByText('Ficha QA isolada', { exact: true })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Ficha QA isolada', { exact: true })).toBeVisible();
  await page.getByText('Ficha QA isolada', { exact: true }).click();
  await button(page, 'Duplicar').click();
  await expect(page.getByText('Ficha QA isolada (cópia)', { exact: true })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText('Ficha QA isolada (cópia)', { exact: true })).toBeVisible();

  // Record a synthetic session, not an instruction for a person to exercise.
  await page.getByText('Ficha QA isolada', { exact: true }).click();
  await button(page, 'Visualizar treino').click();
  await button(page, 'Iniciar primeira série').click();
  await expect(button(page, 'Finalizar treino')).toBeDisabled();
  await button(page, 'Próxima série').click();
  await expect(page.getByText('Ficha QA isolada · 1 séries concluídas', { exact: true })).toBeVisible();
  await button(page, 'Finalizar treino').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Treino concluído|Registro parcial/ })).toBeVisible();
  await button(page, 'Ver histórico').click();
  await expect(page.getByText('Ficha QA isolada', { exact: true })).toBeVisible();
  await page.reload();
  await button(page, 'Histórico').click();
  await expect(page.getByText('Ficha QA isolada', { exact: true })).toHaveCount(1);

  // Independent browser storage partitions, not two authenticated cloud accounts.
  const other = await browser.newContext({ baseURL: origin });
  try {
    await onlyLocal(other);
    const second = await other.newPage();
    await localProfile(second, 'Pessoa QA B');
    await activities(second);
    await expect(second.getByText('Nenhuma atividade', { exact: true })).toBeVisible();
    await expect(second.getByText('Ficha QA isolada', { exact: true })).toHaveCount(0);
  } finally {
    await other.close();
  }
});

test('protected days and navigation still accessible from a local profile', async ({ page }) => {
  await localProfile(page, 'Pessoa QA Descanso');
  await page.goto('/ofensiva/');
  await expect(page.getByRole('heading', { name: 'Ofensiva', exact: true })).toBeVisible();
  await expect(page.getByText('Dias protegidos', { exact: true })).toBeVisible();
  await button(page, 'Seg').click();
  await button(page, 'Qua').click();
  await expect(button(page, 'Ter')).toBeDisabled();
  await button(page, 'Salvar dias protegidos').click();
  await expect(page.getByText('Dias protegidos salvos.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(button(page, 'Seg')).toBeDisabled();
  await expect(page.getByText(/Seleção válida a partir de/)).toBeVisible();
  await page.goto('/agenda/');
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible();
});

test('institutional pages are public and status signals uncertainty correctly', async ({ page, request }) => {
  await page.goto('/apresentacao/');
  await expect(page.getByRole('heading', { name: 'Your way to be healthy.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir KYNEX', exact: true })).toHaveAttribute('href', '/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://kynex.hcordeirobrito.workers.dev/apresentacao/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://kynex.hcordeirobrito.workers.dev/icon-512.png');
  await page.getByRole('link', { name: 'Suporte', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Suporte', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'kynex.app@gmail.com', exact: true })).toHaveAttribute('href', 'mailto:kynex.app@gmail.com');
  await page.getByRole('link', { name: 'Ver status', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Status dos serviços', exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Resposta recebida');
  await expect(page.getByText('Não monitorados por esta página.', { exact: true })).toBeVisible();
  await page.route('**/release.json?status=*', route => route.fulfill({
    status: 503, contentType: 'application/json', body: '{}',
  }));
  await button(page, 'Verificar agora').click();
  await expect(page.getByRole('status')).toHaveText('Não foi possível verificar');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x => new URL(x[1]).pathname))
    .toEqual(['/apresentacao/', '/privacidade/', '/termos/', '/suporte/', '/status/']);
  expect(await (await request.get('/robots.txt')).text()).toContain('/sitemap.xml');
  const shell = await (await request.get('/social/')).text();
  expect(shell).toContain('name="robots" content="noindex, follow"');
});

test('settings and contact work offline without exposing admin controls', async ({ page, context }) => {
  await localProfile(page, 'Pessoa QA Configurações');
  await page.goto('/configuracoes/');
  await expect(page.getByRole('heading', { name: 'Configurações', exact: true })).toBeVisible();
  await expect(button(page, 'Relatar bug por e-mail')).toBeVisible();
  await expect(button(page, 'Consultar fila')).toHaveCount(0);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Central de ajuda', { exact: true })).toBeVisible();
  await context.setOffline(false);
});
