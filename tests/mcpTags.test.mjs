import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Run the real MCP handler with the checkout's libraries and Supabase client.
// Only the Deno listener and HTTP boundary are simulated. No credentials or live writes.
let handle;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('https://raw.githubusercontent.com/reinan33233323-eng/fincore-pessoal/')) {
      return next(new URL('../src/lib/' + specifier.split('/').at(-1), import.meta.url).href);
    }
    return next(specifier === 'npm:@supabase/supabase-js@2' ? '@supabase/supabase-js' : specifier);
  },
});
const url = 'https://fincore.invalid';
globalThis.Deno = { env: { get: key => key === 'SUPABASE_URL' ? url : 'test' }, serve: fn => { handle = fn; } };
try {
  await import('../supabase/functions/fincore-mcp/index.ts');
} finally {
  hooks.deregister();
  delete globalThis.Deno;
}

const card = { id: crypto.randomUUID(), name: 'Cartão', closing_day: 25, due_day: 5 };
const bank = { id: crypto.randomUUID(), name: 'Banco' };
const unit = 'Teste';
const base = { kind: 'despesa', unit, category: 'Casa', date: '2026-12-05', status: 'previsto', amount: 10, tags: [] };
const item = data => ({ ...base, id: crypto.randomUUID(), ...data });
const period = { de: '2026-12-01', ate: '2026-12-31' };

function fixture(t, entries = []) {
  const writes = [];
  const tables = {
    entries, banks: [bank], credit_cards: [card], cost_centers: [{ name: unit }],
    categories: [{ name: 'Casa', unit, kind: 'despesa' }, { name: 'Salário', unit, kind: 'receita' }],
  };
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init);
    const { pathname, searchParams: params } = new URL(request.url);
    const path = pathname.replace('/rest/v1/', '');
    if (path === '/auth/v1/user') return Response.json({ id: 'user' });
    if (path === 'rpc/is_master') return Response.json(true);
    if (request.method !== 'GET') {
      const data = await request.json();
      writes.push({ path, data, params, method: request.method });
      if (path === 'rpc/edit_personal_entry_occurrences') return Response.json(data.patches);
      if (request.method === 'POST') return Response.json(null);
      assert.equal(request.method, 'PATCH');
      assert.equal(path, 'entries');
      assert.match(request.headers.get('Prefer'), /count=exact/);
      const changed = entries.filter(row => [...params].every(([col, val]) => val === 'eq.' + row[col]));
      for (const row of changed) Object.assign(row, data);
      return new Response(null, { status: 204, headers: { 'Content-Range': '*/' + changed.length } });
    }
    let rows = tables[path];
    for (const [col, op] of params) {
      if (op.startsWith('eq.')) rows = rows.filter(row => String(row[col]) === op.slice(3));
      if (op === 'neq.{}') rows = rows.filter(row => row[col]?.length);
    }
    const start = Number(params.get('offset'));
    rows = rows.slice(start, start + Number(params.get('limit') || 1000));
    return Response.json(params.get('select') === 'tags' ? rows.map(({ tags }) => ({ tags })) : rows);
  });

  async function rpc(method, params) {
    const response = await handle(new Request(url, {
      method: 'POST', headers: { authorization: 'Bearer test' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }));
    assert.equal(response.status, 200);
    const { result } = await response.json();
    if (result.isError) throw new Error(result.content[0].text);
    return result;
  }
  const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).structuredContent;
  return { writes, rpc, call };
}

test('MCP advertises optional tag parameters and the tag report dimension', async t => {
  const { rpc } = fixture(t);
  const { tools } = await rpc('tools/list');
  const schema = name => tools.find(tool => tool.name === name).inputSchema;
  for (const name of ['fincore_lancar', 'fincore_editar']) {
    assert.equal(schema(name).properties.tags.type, 'array');
    assert.equal(schema(name).properties.tags.items.type, 'string');
    assert.ok(!schema(name).required.includes('tags'));
  }
  for (const name of ['fincore_relatorio', 'fincore_lancamentos']) assert.equal(schema(name).properties.tag.type, 'string');
  assert.ok(schema('fincore_relatorio').properties.agrupar_por.enum.includes('tag'));
});

test('MCP propagates cleaned tags to every installment and recurrence on both payment sources', async t => {
  const { call, writes } = fixture(t);
  const input = { tipo: 'despesa', valor: 100, centro: unit, categoria: 'Casa', data: base.date,
    tags: ['  Viagem   longa ', 'viagem longa', '  ', 'Saúde', 'SAÚDE'] };
  for (const source of [{ banco: bank.name }, { cartao: card.name }]) {
    for (const [plan, length] of [[{ parcelas: 3 }, 3], [{ recorrencia: 'mensal' }, 36], [{ recorrencia: 'semanal' }, 156]]) {
      const result = await call('fincore_lancar', { ...input, ...plan, ...source });
      const data = writes.at(-1).data;
      const rows = source.cartao ? data.purchases : data;
      assert.equal(result.lancamentos, length);
      assert.equal(rows.length, length);
      for (const row of rows) assert.deepEqual(row.tags, ['Viagem longa', 'Saúde']);
    }
  }
  await call('fincore_lancar', { ...input, banco: bank.name, tags: undefined });
  assert.deepEqual(writes.at(-1).data[0].tags, []);
});

test('MCP tag-only bank edits replace or clear, preserving optimistic checks and scope', async t => {
  const series_id = crypto.randomUUID();
  const a = item({ series_id, tags: ['A'] }), b = item({ series_id, tags: ['B'] });
  const { call, writes } = fixture(t, [a, b, item({})]);
  await call('fincore_editar', { id: a.id, escopo: 'um', tags: [' Nova ', 'NOVA'] });
  assert.deepEqual(writes[0].data.patches, [{ id: a.id, changes: { tags: ['Nova'] }, expected: { tags: ['A'] } }]);
  await call('fincore_editar', { id: b.id, escopo: 'serie', tags: [] });
  assert.deepEqual(writes[1].data.patches, [a, b].map(({ id, tags }) => ({ id, changes: { tags: [] }, expected: { tags } })));
  await call('fincore_editar', { id: a.id, descricao: 'Alterada' });
  assert.deepEqual(writes[2].data.patches[0].changes, { description: 'Alterada' });
  for (const tags of [null, [9], '[9]', '["A"', 9]) await assert.rejects(call('fincore_editar', { id: a.id, tags }), /lista de textos/);
  assert.equal(writes.length, 3);
});

test('MCP accepts tags sent as JSON text or separated by commas', async t => {
  const a = item({ tags: ['A'] });
  const { call, writes } = fixture(t, [a]);
  for (const [tags, expected] of [
    ['["japonês","cerveja"]', ['japonês', 'cerveja']], [' ["Bar, noite"] ', ['Bar, noite']],
    ['japonês, cerveja, Japones', ['japonês', 'cerveja']], ['teste', ['teste']], ['[]', []], ['  ', []],
  ]) {
    await call('fincore_editar', { id: a.id, tags });
    assert.deepEqual(writes.at(-1).data.patches[0].changes, { tags: expected });
  }
  await call('fincore_lancar', { tipo: 'despesa', valor: 10, centro: unit, categoria: 'Casa', data: base.date, banco: bank.name, tags: '["teste"]' });
  assert.deepEqual(writes.at(-1).data[0].tags, ['teste']);
});

test('MCP edits only the tags column on paid purchases and mixed-status series', async t => {
  const props = { credit_card_id: card.id, series_id: crypto.randomUUID(), tags: ['A'] };
  const paid = item({ ...props, status: 'realizado', paid_date: base.date, card_checked: true });
  const original = { ...paid }, open = item(props), other = item({ ...props, series_id: crypto.randomUUID() });
  const { call, writes } = fixture(t, [paid, open, other]);
  await call('fincore_editar', { id: paid.id, tags: ['B'] });
  assert.deepEqual(paid, { ...original, tags: ['B'] });
  assert.deepEqual(open.tags, ['A']);
  const result = await call('fincore_editar', { id: open.id, tags: [], escopo: 'serie' });
  assert.equal(result.ocorrencias, 2);
  assert.deepEqual(paid, { ...original, tags: [] });
  assert.deepEqual(open.tags, []);
  assert.deepEqual(other.tags, ['A']);
  assert.ok(writes.every(w => w.method === 'PATCH' && Object.keys(w.data).join() === 'tags'));
  await assert.rejects(call('fincore_editar', { id: paid.id, tags: ['X'], valor: 100 }), /somente tags/);
  await assert.rejects(call('fincore_editar', { id: open.id, escopo: 'serie', tags: [], valor: 100 }), /somente tags/);
  assert.equal(writes.length, 2);
  await call('fincore_editar', { id: open.id, descricao: 'Outra' });
  assert.ok(!('tags' in writes[2].data.purchases[0]));
});

test('MCP filters before limiting, keeps pagination and lists all distinct tags', async t => {
  const rows = Array.from({ length: 1000 }, () => item({ tags: ['Viagem longa'] }));
  rows.push(item({ tags: [' Viagem ', 'VIAGEM'] }), item({ tags: ['viagem'] }));
  const { call } = fixture(t, rows);
  const result = await call('fincore_lancamentos', { ...period, tag: ' VIAGEM ', limite: 1 });
  assert.equal(result.mais_resultados, true);
  assert.equal(result.lancamentos[0].id, rows[1000].id);
  assert.deepEqual(result.lancamentos[0].tags, ['Viagem']);
  assert.deepEqual((await call('fincore_cadastros', {})).tags, ['Viagem', 'Viagem longa']);
  await assert.rejects(call('fincore_lancamentos', { ...period, tag: ' ' }), /tag válida/);
});

test('MCP counts each entry once overall, with overlapping tag groups and effective values', async t => {
  const { call } = fixture(t, [
    item({ status: 'realizado', amount: 10, juros: 2, discount: 0.5, tags: [' Casa ', 'CASA', 'Viagem'] }),
    item({ kind: 'receita', amount: 30, tags: ['casa'] }), item({ amount: 3 }),
    item({ amount: 50, tags: ['Viagem'], invoice_adjustment: true }),
  ]);
  const report = await call('fincore_relatorio', { ...period, agrupar_por: 'tag' });
  assert.deepEqual(report.totais, { receitas: 30, despesas: 14.5, saldo: 15.5, receitas_realizadas: 0, despesas_realizadas: 11.5, lancamentos: 3 });
  assert.deepEqual(report.grupos.map(g => [g.grupo, g.saldo, g.lancamentos]), [['Casa', 18.5, 2], ['Viagem', -11.5, 1], ['(sem tag)', -3, 1]]);
  const only = await call('fincore_relatorio', { ...period, tag: 'viagem', agrupar_por: 'centro' });
  assert.equal(only.totais.lancamentos, 1);
  assert.equal(only.grupos[0].saldo, -11.5);
  assert.deepEqual((await call('fincore_lancamentos', period)).lancamentos[2].tags, []);
});
