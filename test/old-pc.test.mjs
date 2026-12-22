import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinations, ids, NEVER } from './helpers.mjs';
import { buildChecklist, recyclingRoute, OPTIONS } from '../src/rules/old-pc-goodbye.js';
import { renderAnswer } from '../src/answer.js';

const base = { owner: 'mine', state: 'works', system: 'windows_11', mac_type: 'not_sure', plan: 'sell', backed_up: 'yes', swollen_battery: 'no', accounts: ['not_sure'] };
const go = (o) => buildChecklist({ ...base, ...o });
const at = (r, id) => ids(r).indexOf(id);
const has = (r, id) => at(r, id) >= 0;
const text = renderAnswer;
const wipeText = (r) => r.steps.find((s) => s.id === 'wipe')?.text ?? '';

test('no wipe for a computer that may not be yours to wipe', () => {
  for (const owner of ['work_or_school', 'someone_who_died', 'not_sure']) assert.ok(!has(go({ owner }), 'wipe'), owner);
});
test('swollen battery: safety first, no wipe', () => {
  const r = go({ swollen_battery: 'yes' });
  assert.equal(ids(r)[0], 'battery_safety'); assert.ok(!has(r, 'wipe'));
  assert.match(text(go({ swollen_battery: 'yes', owner: 'work_or_school' })), /IT department/);
  assert.match(text(go({ swollen_battery: 'yes', owner: 'someone_who_died' })), /executor/);
  assert.match(text(go({ swollen_battery: 'yes', backed_up: 'no' })), /not backed up|only copy/i);
});
test('dead or not starting, and not backed up: do not dispose', () => {
  for (const state of ['wont_turn_on', 'wont_start']) for (const backed_up of ['no', 'not_sure']) {
    const r = go({ state, backed_up });
    assert.equal(ids(r)[0], 'do_not_dispose_yet'); assert.ok(!has(r, 'wipe') && !has(r, 'destroy_drive'));
  }
});
test('a dead screen still gets a back-up and a wipe', () => {
  const r = go({ state: 'dead_screen', backed_up: 'no' });
  assert.ok(has(r, 'back_up') && has(r, 'wipe') && at(r, 'connect_monitor') < at(r, 'back_up'));
});
test('Windows 11, sell', () => {
  const r = go({});
  assert.match(wipeText(r), /Clean data/); assert.match(wipeText(r), /Settings/);
  assert.ok(at(r, 'unlink_microsoft_account') > at(r, 'wipe'));
});
test('a computer that will not start is never sent to Settings', () => {
  for (const state of ['wont_turn_on', 'wont_start']) for (const system of OPTIONS.system) for (const mac_type of OPTIONS.mac_type) {
    const r = go({ state, system, mac_type });
    assert.doesNotMatch(r.steps.map((s) => s.text).join(), /Settings, |System Settings|System Preferences/, `${state} ${system} ${mac_type}`);
  }
  assert.match(text(go({ state: 'wont_start' })), /recovery menu/i);
});
test('old Windows is not told to reset', () => {
  assert.doesNotMatch(text(go({ system: 'windows_7_or_older' })), /Reset this PC/);
  assert.ok(has(go({ system: 'windows_7_or_older' }), 'destroy_drive'));
  assert.match(text(go({ system: 'windows_8' })), /recycl/i);
});
test('Macs', () => {
  const E = /Erase All Content and Settings/;
  assert.match(wipeText(go({ system: 'macos_12_or_later', mac_type: 'apple_silicon' })), E);
  assert.match(wipeText(go({ system: 'macos_12_or_later', mac_type: 'intel_t2' })), E);
  for (const o of [{ system: 'macos_12_or_later', mac_type: 'intel_older' }, { system: 'macos_10_14_or_older', mac_type: 'intel_t2' }, { system: 'macos_12_or_later', mac_type: 'apple_silicon', state: 'wont_start' }]) {
    assert.doesNotMatch(wipeText(go(o)), E); assert.match(wipeText(go(o)), /Recovery/);
  }
  assert.match(text(go({ system: 'macos_10_14_or_older', mac_type: 'intel_older' })), /iTunes/);
  assert.doesNotMatch(text(go({ system: 'macos_10_15_or_11', mac_type: 'intel_older' })), /iTunes/);
});
test('Windows 10 passed on: update end date', () => assert.match(text(go({ system: 'windows_10', plan: 'donate' })), /12 October 2027/));

test('once the estate is settled the checklist opens up', () => {
  const r = go({ owner: 'inherited_estate_settled' });
  assert.ok(has(r, 'wipe') && at(r, 'get_agreement') < at(r, 'wipe'));
  assert.match(text(go({ owner: 'someone_who_died' })), /estate is settled/);
});
test('Chromebooks are reset, not destroyed', () => {
  const r = go({ system: 'chromebook', plan: 'donate' });
  assert.match(wipeText(r), /Powerwash/); assert.ok(!has(r, 'destroy_drive')); assert.doesNotMatch(text(r), /winver|BitLocker/);
});
test('an unknown system is identified before anything is destroyed', () => {
  for (const system of ['windows_not_sure', 'other_or_not_sure']) assert.ok(at(go({ system }), 'find_version') === 0, system);
  assert.equal(ids(go({ system: 'macos_not_sure', mac_type: 'apple_silicon' }))[0], 'find_version');
});
test('not sure if it starts: try it first', () => assert.equal(ids(go({ state: 'not_sure' }))[0], 'try_starting'));
test('swollen and plugged in', () => {
  assert.match(text(go({ swollen_battery: 'yes' })), /at the wall/);
  assert.ok(!has(go({ swollen_battery: 'yes', owner: 'work_or_school' }), 'ring_council'));
  assert.equal(ids(go({ swollen_battery: 'not_sure', owner: 'work_or_school' }))[0], 'check_battery');
});
test('accounts and apps change the list', () => {
  assert.ok(has(go({ accounts: ['adobe'] }), 'deactivate_adobe') && !has(go({ accounts: ['none'] }), 'deactivate_adobe'));
  assert.ok(has(go({ accounts: ['itunes'] }), 'sign_out_apple') && !has(go({ accounts: ['none'] }), 'sign_out_apple'));
  assert.ok(!has(go({ accounts: ['none'] }), 'unlink_microsoft_account'));
});
test('Windows 8 is recycled, not passed on', () => { for (const plan of ['sell', 'donate', 'give_away']) { const r = go({ system: 'windows_8', plan }); assert.ok(has(r, 'recycle') && !has(r, 'hand_over')); } });
test('no offer of help that would need a repair', () => { for (const state of ['wont_start', 'wont_turn_on']) assert.equal(go({ state }).service, undefined); });

test('every checklist holds together', () => {
  let n = 0;
  for (const input of combinations({ ...OPTIONS, accounts: [['not_sure'], ['none'], ['microsoft_account', 'adobe'], ['itunes', 'apple_account']] })) {
    const r = buildChecklist(input);
    const where = JSON.stringify(input);
    n++;
    assert.ok(r.steps.length && r.headline, where);
    assert.equal(new Set(ids(r)).size, r.steps.length, where);
    if (has(r, 'wipe')) {
      assert.ok(has(r, 'back_up') && at(r, 'back_up') < at(r, 'wipe'), where);
      assert.equal(ids(r)[at(r, 'wipe') - 1], 'unplug_backup_drive', where);
      assert.match(text(r), /never choose “Keep my files”|Recovery|Erase All|Powerwash/i, where);
      assert.ok(!['work_or_school', 'someone_who_died', 'not_sure'].includes(input.owner) && input.swollen_battery !== 'yes', where);
    }
    if (n % 5 === 0) assert.doesNotMatch(text(r), NEVER, where);
    if (['wont_turn_on', 'wont_start', 'not_sure'].includes(input.state) && input.backed_up !== 'yes') assert.ok(!has(r, 'wipe') && !has(r, 'destroy_drive'), where);
  }
  assert.ok(n > 50000, String(n));
});

test('recycling routes', () => {
  const route = (o) => recyclingRoute({ buying_replacement: 'no', swollen_battery: 'no', ...o });
  assert.ok(has(route({ longest_side_cm: 24 }), 'large_shop'));
  assert.ok(!has(route({ longest_side_cm: 25 }), 'large_shop'));
  assert.ok(has(route({ buying_replacement: 'yes' }), 'retailer')); assert.ok(!has(route({}), 'retailer'));
  assert.equal(ids(route({ swollen_battery: 'yes', buying_replacement: 'yes', longest_side_cm: 20 }))[0], 'battery_safety');
  assert.ok(!has(route({ swollen_battery: 'yes', buying_replacement: 'yes' }), 'retailer'));
  for (const o of combinations({ buying_replacement: ['yes', 'no', 'not_sure'], swollen_battery: ['yes', 'no', 'not_sure'], longest_side_cm: [undefined, 1, 24, 25, 60] })) {
    const r = recyclingRoute(o);
    assert.ok(has(r, 'council'), JSON.stringify(o));
    assert.doesNotMatch(text(r), /every shop|all shops|any shop must|undefined/i);
  }
});
test('a Mac that will not start is removed from the account after the erase', () => {
  const r = go({ state: 'wont_start', system: 'macos_12_or_later' });
  assert.ok(at(r, 'remove_from_apple_account') > at(r, 'wipe') && !has(r, 'sign_out_mac'));
});

test('second review: old computers', () => {
  for (const system of OPTIONS.system.filter((x) => x.startsWith('macos'))) assert.match(text(go({ owner: 'inherited_estate_settled', system })), /ask Apple/, system);
  for (const system of ['windows_10', 'macos_12_or_later']) assert.match(text(go({ state: 'wont_start', system })), /won’t finish/);
  assert.doesNotMatch(text(go({ system: 'chromebook' })), /Adobe/);
});
