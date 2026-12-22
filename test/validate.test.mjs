import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as z from 'zod';
import { eraOf } from '../src/servers/british-house-wifi-planner.js';
import { choice, choices, wholeNumber, pastDate, normaliseArguments, ukToday, isRealDate, addMonths } from '../src/validate.js';

const schema = z.strictObject({
  drive_type: choice(['ssd', 'hard_drive', 'not_sure'], 'Drive type'),
  days: wholeNumber(0, 3650, 'Days').optional(),
  things: choices(['a', 'b', 'none'], 'Things', { alone: ['none'] }).optional(),
  paid: pastDate('Payment date').optional(),
});
const check = (args) => schema.safeParse(normaliseArguments(args));
const message = (args) => {
  const r = check(args);
  assert.equal(r.success, false, `expected a refusal for ${JSON.stringify(args)}`);
  return r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
};

test('friendly spellings are accepted', () => {
  assert.equal(check({ drive_type: 'SSD' }).data.drive_type, 'ssd');
  assert.equal(check({ drive_type: 'Hard Drive' }).data.drive_type, 'hard_drive');
  assert.equal(check({ drive_type: ' hard-drive ' }).data.drive_type, 'hard_drive');
  assert.equal(check({ drive_type: 'HDD' }).data.drive_type, 'hard_drive');
  assert.equal(check({ drive_type: "don't know" }).data.drive_type, 'not_sure');
  assert.equal(check({ drive_type: 'ssd', days: '12' }).data.days, 12);
});

test('a wrong choice is refused with the allowed list', () => {
  const m = message({ drive_type: 'floppy' });
  for (const w of ['ssd', 'hard_drive', 'not_sure']) assert.ok(m.includes(w), m);
  assert.ok(!m.includes('floppy'), 'does not repeat what was sent');
});

test('missing fields are named', () => assert.match(message({}), /drive_type: .*(missing|needed)/i));
test('unknown fields are refused', () => assert.match(message({ drive_type: 'ssd', postcode: 'SL5' }), /postcode/));
test('duplicates are refused', () => assert.match(message({ drive_type: 'ssd', things: ['a', 'A'] }), /once/));
test('a choice that must stand alone is refused with others', () => assert.match(message({ drive_type: 'ssd', things: ['a', 'none'] }), /on its own/));
test('decimals and negative numbers are refused', () => {
  assert.match(message({ drive_type: 'ssd', days: 1.5 }), /whole number/);
  assert.match(message({ drive_type: 'ssd', days: -1 }), /0 to 3650/);
});

test('future and impossible dates are refused', () => {
  assert.match(message({ drive_type: 'ssd', paid: '2999-01-01' }), /future/);
  assert.match(message({ drive_type: 'ssd', paid: '2026-02-30' }), /real date/);
  assert.match(message({ drive_type: 'ssd', paid: '22/12/2026' }), /YYYY-MM-DD/);
  assert.equal(check({ drive_type: 'ssd', paid: '2024-02-29' }).success, true);
  assert.equal(isRealDate('2025-02-29'), false);
});

test('today is worked out in UK time', () => {
  assert.equal(ukToday(new Date('2026-07-01T23:30:00Z')), '2026-07-02');
  assert.equal(ukToday(new Date('2026-12-22T23:30:00Z')), '2026-12-22');
});

test('months are added without spilling into the next month', () => {
  assert.equal(addMonths('2026-12-22', 13), '2028-01-22');
  assert.equal(addMonths('2025-01-31', 13), '2026-02-28');
  assert.equal(addMonths('2023-01-31', 13), '2024-02-29');
});

test('deeply nested input does not crash the tidy-up', () => {
  let deep = 'x';
  for (let i = 0; i < 5000; i++) deep = [deep];
  assert.doesNotThrow(() => normaliseArguments({ drive_type: deep }));
});

test('years and decades land in the right era', () => {
  const built = (v) => normaliseArguments({ built: v }, { aliases: { built: eraOf } }).built;
  assert.deepEqual(['1930s', '1930', 'Victorian', '1944', '1945', '60s', '1960s', '1979', '1985', 2005, 'new build', '1945-1979'].map(built), ['before_1945', 'before_1945', 'before_1945', 'before_1945', '1945_to_1979', '1945_to_1979', '1945_to_1979', '1945_to_1979', '1980_onwards', '1980_onwards', '1980_onwards', '1945_to_1979']);
});
