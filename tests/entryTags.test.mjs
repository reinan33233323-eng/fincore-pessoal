import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_TAGS, addTags, matchesTags, tagColor, searchTags, tagOptions, tagTotal } from '../src/lib/entryTags.ts';
import { quickBankEntry, quickCardData, newCardPurchaseRows } from '../src/lib/quickEntry.ts';
import { entryEdits } from '../src/lib/entryEdit.ts';
import { cardInvoices } from '../src/lib/cardLedger.ts';

test('reuses tags, ignores blanks, preserves accents and accepts the final unconfirmed draft', () => {
  const options = tagOptions([{}, { tags: ['Viagem', 'Saúde'] }, { tags: ['saude', 'VIAGEM'] }]);
  assert.deepEqual(options, ['Saúde', 'Viagem']);
  const old = ['Casa'];
  assert.deepEqual(addTags(old, ' #SAUDE, saúde , # , CASA, Projeto   novo ', options),
    ['Casa', 'Saúde', 'Projeto novo']);
  assert.deepEqual(old, ['Casa']);
  assert.deepEqual(addTags([], '', options), []);
});

test('tag filter matches any exact selection, supports untagged and combines with other filters', () => {
  const list = [
    { id: 1, bankId: 'A', tags: ['Viagem', 'Saúde'] },
    { id: 2, bankId: 'A', tags: ['Viagem longa'] },
    { id: 3, bankId: 'B', tags: ['SAUDE'] },
    { id: 4, bankId: 'A' },
    { id: 5, bankId: 'A', tags: [] },
  ];
  const filter = tags => list.filter(e => e.bankId === 'A' && matchesTags(e, tags)).map(e => e.id);
  assert.deepEqual(filter(['viagem']), [1]);
  assert.deepEqual(filter(['Viagem longa', 'SAUDE']), [1, 2]);
  assert.deepEqual(filter(['']), [4, 5]);
  assert.deepEqual(filter(['Saúde', '']), [1, 4, 5]);
  assert.deepEqual(filter([]), [1, 2, 4, 5]);
  assert.equal(searchTags(list[0], '#sau'), true);
  assert.equal(searchTags(list[2], 'saúde'), true);
  assert.equal(searchTags(list[3], 'casa'), false);
});

test('single or series tag edits respect scope, per-month exceptions and settlements', () => {
  const a = { id: 'a', seriesId: 's', date: '2026-11-30', recurrence: 'mensal', status: 'realizado', paidDate: '2026-11-27', amount: 800 };
  const b = { ...a, id: 'b', date: '2026-12-30', status: 'previsto', paidDate: null, tags: ['Dezembro'] };
  const edit = (form, scope) => entryEdits([a, b], a, { date: a.date, ...form }, scope).map(r => r.after);
  assert.deepEqual(edit({ tags: ['Extra'] }, 'one'), [{ ...a, tags: ['Extra'] }]);
  assert.deepEqual(edit({ tags: ['Extra'] }, 'series'), [{ ...a, tags: ['Extra'] }, { ...b, tags: ['Extra'] }]);
  assert.deepEqual(edit({ tags: [], description: 'Salário' }, 'series')[1].tags, b.tags);
  assert.deepEqual(entryEdits([a, b], b, { date: b.date, tags: [] }, 'one')[0].after, { ...b, tags: [] });
});

test('quick entry and all card installments retain tags, a whole invoice does not inherit them', () => {
  const input = { description: 'Teste', amount: 100, date: '2026-12-20', installments: 3, tags: ['Férias'] };
  const card = { id: 'cc', name: 'Cartão', closing_day: 25, due_day: 5 };
  assert.deepEqual(quickBankEntry(input, 'bank').tags, input.tags);
  const rows = newCardPurchaseRows(quickCardData(input), card);
  assert.equal(rows.length, 3);
  assert.ok(rows.every(row => matchesTags(row, ['ferias'])));
  assert.deepEqual(cardInvoices(rows, [card]).map(invoice => invoice.tags), [[], [], []]);
  assert.equal(rows.reduce((sum, e) => sum + Math.round(e.amount * 100), 0), 10000);
});

test('fixed owner tags are always offered and never match each other', () => {
  assert.deepEqual(tagOptions([{ tags: FIXED_TAGS }]), ['Gisele', 'Reinan', 'Reinan e Gisele']);
  assert.deepEqual(tagOptions([{ tags: FIXED_TAGS }, { tags: ['reinan'] }]), FIXED_TAGS);
  assert.equal(new Set(FIXED_TAGS.map(tag => tagColor(tag).background)).size, 3);
  assert.deepEqual(tagColor(' REINAN '), tagColor('Reinan'));
  assert.deepEqual(tagColor('Viagem'), tagColor('viagem'));
  const entry = { tags: ['Reinan e Gisele'] };
  assert.ok(matchesTags(entry, ['Reinan e Gisele']));
  assert.ok(!matchesTags(entry, ['Reinan']) && !matchesTags(entry, ['Gisele']));
});

test('tag total splits paid and open, applies discounts and keeps income apart', () => {
  const total = tagTotal([
    { kind: 'despesa', status: 'realizado', amount: 387.89, discount: 7.5 },
    { kind: 'despesa', status: 'previsto', amount: 0.1 },
    { kind: 'despesa', status: 'previsto', amount: 0.2 },
    { kind: 'receita', status: 'previsto', amount: 100 },
  ]);
  assert.deepEqual(total, { count: 4, expense: 380.69, paid: 380.39, open: 0.3, income: 100 });
  assert.deepEqual(tagTotal([]), { count: 0, expense: 0, paid: 0, open: 0, income: 0 });
});
