import test from 'node:test';
import assert from 'node:assert/strict';
import { canCheck, clearConfirmed } from '../src/lib/checks.ts';

test('a local mark stays until the loaded row confirms it', () => {
  const pending = { a: true, b: false, c: true };
  assert.equal(clearConfirmed(pending, [{ id: 'a', cardChecked: false }, { id: 'z', cardChecked: true }]), pending);
  assert.deepEqual(clearConfirmed(pending, [{ id: 'a', cardChecked: true }, { id: 'b' }, { id: 'c' }]), { c: true });
});

test('only real entries can be checked in the entries list', () => {
  assert.equal(canCheck({ id: 'a' }), true);
  assert.equal(canCheck({ id: 'a', creditCardId: 'nu' }), false);
  assert.equal(canCheck({ id: 'a', balanceAdjustment: true }), false);
  assert.equal(canCheck({ id: 'a', cardPayment: true }), false);
});
