import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACTS } from '../src/facts.js';
import { ukToday, isRealDate } from '../src/validate.js';

test('every fact has a value, a source and a checked date', () => {
  assert.ok(Object.keys(FACTS).length > 20);
  for (const [key, f] of Object.entries(FACTS)) {
    assert.ok(f.value !== undefined && f.value !== '', `${key} value`);
    assert.ok(f.name?.length > 3, `${key} name`);
    assert.equal(new URL(f.source).protocol, 'https:', `${key} source`);
    assert.ok(isRealDate(f.checked) && f.checked <= ukToday(), `${key} checked`);
  }
});
