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
  await page.goto('/termos/');
  await expect(page.getByRole('heading', { name: 'Termos de Uso', exact: true })).toBeVisible();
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
