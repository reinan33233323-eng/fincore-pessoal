import test from 'node:test';
import assert from 'node:assert/strict';
import { isBusy, pageVersion } from '../src/lib/autoUpdate.ts';

test('reads the published version from relative and absolute script addresses', () => {
  assert.equal(pageVersion('<script type="module" crossorigin src="./assets/index-BIcAy_-H.js"></script>'), 'assets/index-BIcAy_-H.js');
  assert.equal(pageVersion('https://site/fincore-pessoal/assets/index-Ab1.js'), 'assets/index-Ab1.js');
  assert.equal(pageVersion('<script src="/src/main.tsx"></script>'), '');
});

test('does not reload over a window, a focused field or typed text', () => {
  const page = (dialog, focused, values) => ({ querySelector: () => dialog, activeElement: { matches: () => focused }, querySelectorAll: () => values.map(value => ({ value })) });
  assert.equal(isBusy(page(null, false, ['', ' '])), false);
  assert.equal(isBusy(page({}, false, [])), true);
  assert.equal(isBusy(page(null, true, [])), true);
  assert.equal(isBusy(page(null, false, ['45,90'])), true);
});
