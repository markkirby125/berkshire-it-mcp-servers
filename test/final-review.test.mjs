// One test for each problem found in the final review, through the real address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { oldApp } from './helpers.mjs';

const ask = async (slug, name, args) => {
  const { body } = await oldApp(worker, `/mcp/${slug}`, 'tools/call', { name, arguments: args });
  return { error: Boolean(body.result?.isError), text: body.result?.content?.[0].text ?? JSON.stringify(body) };
};
const undelete = (a) => ask('undelete-odds', 'estimate_recovery_odds', a);
const scam = (a) => ask('scam-first-hour-uk', 'build_scam_action_plan', { still_happening: 'neither', ...a });
const refund = (a) => ask('scam-first-hour-uk', 'check_refund_deadline', a);
const wifi = (a) => ask('british-house-wifi-planner', 'predict_weak_rooms', { home: 'house', rooms: [{ room: 'kitchen', walls: 2, floors: 0 }], ...a });
const oldPc = (a) => ask('old-pc-goodbye', 'build_goodbye_checklist', { owner: 'mine', state: 'works', backed_up: 'yes', swollen_battery: 'no', plan: 'sell', ...a });
const count = (text, re) => (text.match(re) ?? []).length;
const before = (text, a, b) => { assert.ok(text.includes(a) && text.includes(b), text); assert.ok(text.indexOf(a) < text.indexOf(b), `${a} should come before ${b}`); };

test('"iCloud" alone is asked about, not guessed', async () => {
  const r = await undelete({ what_happened: 'deleted', where: 'iphone', cloud: 'iCloud', days_since: 3 });
  assert.ok(r.error); assert.match(r.text, /icloud_drive.*icloud_photos/);
});
test('a helper is not told to tell the person sitting next to them', async () => {
  const r = await scam({ what_happened: 'remote_access', device: 'laptop', device_owner: 'someone_elses', helping_someone: true });
  assert.doesNotMatch(r.text, /Tell the owner of the device/); assert.match(r.text, /belongs to someone else, tell them too/);
  assert.match((await scam({ what_happened: 'remote_access', device: 'laptop', device_owner: 'someone_elses' })).text, /Tell the owner of the device/);
});
test('a first payment on its own does not close the door on later ones', async () => {
  const r = await refund({ who_paid: 'someone_else', how_paid: 'uk_bank_transfer', first_payment: '2025-10-01' });
  assert.match(r.text, /later ones may still be open/); assert.equal(count(r.text, /When was the last payment made\?/g), 1);
  assert.equal(count((await refund({ who_paid: 'not_sure', how_paid: 'uk_bank_transfer', first_payment: '2025-10-01' })).text, /When was the last payment made\?/g), 1);
});
test('an unknown payment type is not told a bank limit is final', async () => {
  assert.match((await refund({ who_paid: 'someone_else', how_paid: 'not_sure', last_payment: '2025-10-01' })).text, /Credit cards have different rules/);
});
test('a device that was taken offline is cleaned before it goes back online', async () => {
  const r = await scam({ what_happened: 'other', device: 'phone', other_safe_device: 'no' });
  before(r.text, 'Remove anything you don’t recognise', 'go back online');
  assert.doesNotMatch((await scam({ what_happened: 'opened_link_only', device: 'phone' })).text, /back online/);
});
test('no step is given twice, and no limit is mentioned that isn’t there', async () => {
  const r = await refund({ who_paid: 'not_sure', how_paid: 'uk_bank_transfer', last_payment: '2024-09-01' });
  assert.equal(count(r.text, /\*\*If the bank says no\.\*\*/g), 1); assert.equal(count(r.text, /formal complaint/g), 1);
  assert.doesNotMatch((await refund({ who_paid: 'not_sure', how_paid: 'credit_card', last_payment: '2026-12-01' })).text, /earlier limit/);
  assert.doesNotMatch((await refund({ who_paid: 'not_sure', how_paid: 'uk_bank_transfer', first_payment: '2025-08-01', last_payment: '2026-06-01' })).text, /Work to the earlier limit/);
});
test('eras are only read when they are clear', async () => {
  for (const built of ['1930s, modernised', '1930s with modern kitchen', 'not new', '00s', '10s', '20s', 'mock Tudor', '1990s Georgian style']) assert.ok((await wifi({ built })).error, built);
  for (const [built, wall] of [['Victorian', 'single brick'], ['Victorian terrace', 'single brick'], ['new build', 'plasterboard'], ['modern', 'plasterboard'], ['30s', 'single brick'], ['60s', 'block'], ["don't know", 'block']]) assert.match((await wifi({ built })).text, new RegExp(`Worked out for ${wall}`), built);
});
test('the router does not go in the garden, and rooms go by the same names as spots', async () => {
  const spots = (a, b) => ask('british-house-wifi-planner', 'compare_router_spots', { home: 'house', built: '1930s', spots: [a, b].map((spot, i) => ({ spot, rooms: [{ room: 'kitchen', walls: i + 1, floors: 0 }] })) });
  assert.ok((await spots('garden_office', 'hall')).error);
  assert.ok(!(await spots('attic', 'lounge')).error);
});
test('a dead screen gets a monitor before anything is read from it', async () => {
  for (const system of ['windows_not_sure', 'other_or_not_sure', 'macos_not_sure']) before((await oldPc({ state: 'dead_screen', system })).text, '**Plug it into a TV or monitor', '**Find out which system it runs');
});
test('someone else’s Mac is their account, not yours', async () => {
  for (const owner of ['inherited_estate_settled', 'relative_or_friend']) {
    const r = await oldPc({ owner, state: 'wont_start', system: 'macos_12_or_later' });
    assert.match(r.text, /Remove it from the owner’s Apple Account/); assert.doesNotMatch(r.text, /your Apple Account/);
  }
  assert.match((await oldPc({ state: 'wont_start', system: 'macos_12_or_later' })).text, /Remove it from your Apple Account/);
  assert.doesNotMatch((await oldPc({ owner: 'inherited_estate_settled', state: 'wont_turn_on', system: 'macos_12_or_later' })).text, /Apple Account/);
});
test('accounts still matter when the drive is destroyed', async () => {
  const seven = await oldPc({ system: 'windows_7', accounts: ['itunes', 'other_paid_software'] });
  assert.match(seven.text, /Deauthorise/); assert.match(seven.text, /licence keys/);
  assert.match((await oldPc({ state: 'wont_turn_on', system: 'windows_11', accounts: ['microsoft_account'] })).text, /Remove it from your Microsoft account/);
  assert.doesNotMatch((await oldPc({ state: 'wont_turn_on', system: 'windows_11', accounts: ['itunes'] })).text, /Deauthorise/);
});
test('odd argument names are refused politely', async () => {
  for (const k of ['hasOwnProperty', 'valueOf', '__defineGetter__', '__lookupGetter__', 'toLocaleString', 'constructor', '__proto__']) {
    const args = JSON.parse(`{"what_happened":"wet","where":"mac","${k}":"x"}`);
    const r = await undelete(args);
    assert.ok(r.text.length > 5, k);
  }
});
test('different words for the same thing are merged; true and don’t know work', async () => {
  assert.ok(!(await scam({ what_happened: ['otp', 'pin'] })).error);
  assert.ok((await scam({ what_happened: ['paid_someone', 'Paid Someone'] })).error);
  assert.ok(!(await scam({ what_happened: ["don't know"] })).error);
  for (const still_happening of [true, false]) assert.ok(!(await scam({ what_happened: 'paid_someone', still_happening })).error);
  assert.ok(!(await oldPc({ system: "don't know" })).error);
});
test('a card’s security code is not a bank login', async () => {
  assert.doesNotMatch((await scam({ what_happened: ['shared_card_details', 'card_security_code'] })).text, /bank login/);
  assert.ok((await scam({ what_happened: 'security_code' })).error);
});
test('a work device is taken offline for the IT team', async () => assert.match((await scam({ what_happened: 'opened_link_only', device: 'laptop', device_owner: 'work' })).text, /Take it offline/));
test('nothing links to tool pages before they exist', () => {
  assert.doesNotMatch(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /\/tools\//);
  assert.doesNotMatch(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8'), /\/tools\//);
});
