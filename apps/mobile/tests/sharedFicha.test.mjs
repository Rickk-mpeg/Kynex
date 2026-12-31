import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog } from '../src/strength/catalog.ts';

test('contrato de compartilhamento aceita somente os IDs do catálogo aprovado', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20261229092000_shared_templates.sql', import.meta.url), 'utf8');
  const acl = sql.match(/ident not in \(([^\n]+)\)/);
  assert.ok(acl, 'Lista canônica ausente');
  const ids = [...acl[1].matchAll(/'([^']+)'/g)].map(item => item[1]);
  assert.deepEqual(ids.sort(), catalog.map(e => e.id).sort(), 'Atualize a validação do contrato ao expandir o catálogo.');
});
