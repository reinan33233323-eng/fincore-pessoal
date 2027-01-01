import test from 'node:test';
import assert from 'node:assert/strict';
import { isMonthKey, shiftMonthKey, yearOptions } from '../src/lib/monthKey.ts';

test('recusa o ano ainda sendo digitado', () => {
  for (const value of ['0002-12', '0020-12', '0202-12', '20262-12', '2026', '2026-13', '']) assert.equal(isMonthKey(value), false, value);
  assert.equal(isMonthKey('2026-12'), true);
});
test('anda pelos meses e vira o ano', () => {
  assert.equal(shiftMonthKey('2027-01', -1), '2026-12');
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  assert.equal(shiftMonthKey('2027-01', -13), '2025-12');
});
test('a lista de anos sempre tem o ano escolhido', () => {
  assert.ok(yearOptions('2026-12', 2027).includes(2026));
  assert.ok(yearOptions('2015-01', 2027).includes(2015));
});
