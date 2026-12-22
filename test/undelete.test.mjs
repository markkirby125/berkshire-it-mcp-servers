import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinations, ids, NEVER } from './helpers.mjs';
import { estimateRecoveryOdds as run, checkWindow, OPTIONS } from '../src/rules/undelete-odds.js';
import { renderAnswer } from '../src/answer.js';

const base = { drive_type: 'not_sure', cloud: 'none', use_since: 'not_sure', backup: 'no' };
const odds = (o) => run({ ...base, ...o });
const text = (r) => renderAnswer(r);

test('failing drive with a backup: no odds, turn it off, mention the backup', () => {
  const r = odds({ what_happened: 'drive_failing', where: 'windows_pc', backup: 'yes' });
  assert.equal(r.odds, null);
  assert.equal(ids(r)[0], 'turn_off');
  assert.match(text(r), /backup/i);
  assert.equal(r.service, undefined);
});
test('saved over in OneDrive: fair, version history, never the bin', () => {
  const r = odds({ what_happened: 'saved_over', where: 'windows_pc', cloud: 'onedrive', days_since: 5 });
  assert.equal(r.odds, 'fair');
  assert.equal(ids(r)[0], 'version_history');
  assert.doesNotMatch(text(r), /recycle bin/i);
  assert.equal(odds({ what_happened: 'saved_over', where: 'windows_pc', cloud: 'onedrive', days_since: 45 }).odds, 'poor');
  assert.equal(odds({ what_happened: 'saved_over', where: 'mac' }).odds, 'poor');
  assert.equal(odds({ what_happened: 'saved_over', where: 'mac', backup: 'yes' }).odds, 'good');
  assert.match(text(odds({ what_happened: 'saved_over', where: 'mac', backup: 'yes' })), /before it was saved over/);
  assert.match(text(odds({ what_happened: 'saved_over', where: 'mac', backup: 'yes' })), /new backup/i);
  assert.match(text(odds({ what_happened: 'saved_over', where: 'windows_pc' })), /Restore previous versions/);
});
test('still in the bin is very good', () => assert.equal(odds({ what_happened: 'still_in_bin', where: 'mac' }).odds, 'very_good'));
test('a USB stick with the file in a bin: only if you can see it there', () => assert.match(odds({ what_happened: 'still_in_bin', where: 'usb_stick' }).headline, /if you can see it/));
test('SSD reset with OneDrive: cloud first', () => {
  const r = odds({ what_happened: 'reset_or_reinstalled', where: 'windows_pc', drive_type: 'ssd', cloud: 'onedrive', days_since: 40 });
  assert.equal(r.odds, 'very_good');
  assert.equal(ids(r)[0], 'check_cloud_first');
});
test('SSD, bin emptied, no copy: very poor', () => assert.equal(odds({ what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'ssd' }).odds, 'very_poor'));
test('external SSD: poor and unplug it', () => {
  const r = odds({ what_happened: 'formatted', where: 'external_ssd', use_since: 'none' });
  assert.equal(r.odds, 'poor');
  assert.equal(ids(r)[0], 'unplug');
});
test('hard drive odds follow use and formatting', () => {
  const hd = (o) => odds({ what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'hard_drive', ...o }).odds;
  assert.equal(hd({ use_since: 'none' }), 'good');
  assert.equal(hd({ use_since: 'light' }), 'fair');
  assert.equal(hd({}), 'fair');
  assert.equal(hd({ use_since: 'heavy' }), 'poor');
  assert.equal(hd({ use_since: 'none', what_happened: 'formatted' }), 'fair');
  assert.equal(hd({ use_since: 'none', what_happened: 'reset_or_reinstalled' }), 'poor');
});
test('iPhone photo gone from Recently Deleted: never good, no Task Manager', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'iphone_ipad' });
  assert.equal(r.odds, 'very_poor');
  assert.doesNotMatch(text(r), /Task Manager|Windows File Recovery/);
});
test('work account puts IT first and still gives the drive answer', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'ssd', cloud: 'work_or_school' });
  assert.equal(ids(r)[0], 'ask_it_department');
  assert.equal(r.odds, 'very_poor');
  assert.equal(r.service, undefined);
});
test('unknown location gives no odds', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'not_sure' });
  assert.equal(r.odds, null);
  assert.ok(ids(r).includes('check_bins'));
});
test('unknown internal drive gives both answers', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'windows_pc', use_since: 'none' });
  assert.deepEqual(r.odds_by_drive, { ssd: 'very_poor', hard_drive: 'good' });
  assert.match(text(r), /Task Manager/);
  assert.doesNotMatch(text(odds({ what_happened: 'bin_emptied', where: 'mac' })), /Task Manager/);
  assert.match(text(odds({ what_happened: 'bin_emptied', where: 'mac' })), /System Information/);
});
test('cloud window', () => {
  const w = (service, days_since_deletion) => checkWindow({ service, days_since_deletion });
  assert.equal(w('onedrive', 12).days_left, 18);
  assert.equal(w('onedrive', 12).status, 'should_be_there');
  assert.equal(w('onedrive', 30).status, 'check_today');
  assert.equal(w('onedrive', 31).status, 'not_expected');
  assert.equal(w('google_photos', 45).status, 'not_expected');
  assert.equal(w('work_or_school', 3).status, 'ask_it_department');
  assert.equal(w('not_sure', 3).status, 'not_known');
});

test('internal drives: installing a tool is not the novice\'s next step', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'hard_drive', use_since: 'none' });
  assert.match(r.steps.at(-1).title, /get help/i);
  assert.match(r.steps.at(-1).text, /overwrite/);
});
test('the drive is left alone while the cloud is checked', () => {
  const r = odds({ what_happened: 'bin_emptied', where: 'external_hard_drive', cloud: 'google_drive', days_since: 3 });
  assert.deepEqual(ids(r).slice(0, 2), ['unplug', 'check_cloud_first']);
});
test('a synced photo bin that was emptied is empty everywhere', () => {
  for (const [where, cloud] of [['iphone_ipad', 'icloud_photos'], ['android', 'google_photos']]) {
    const r = odds({ what_happened: 'bin_emptied', where, cloud, days_since: 5 });
    assert.equal(r.odds, 'very_poor');
    assert.doesNotMatch(text(r), /separate from/);
  }
  assert.equal(odds({ what_happened: 'bin_emptied', where: 'iphone_ipad', cloud: 'google_photos', days_since: 5 }).odds, 'very_good');
});
test('a wiped device with a cloud copy and a backup still looks in the cloud first', () => assert.equal(ids(odds({ what_happened: 'formatted', where: 'windows_pc', cloud: 'onedrive', backup: 'yes' }))[0], 'check_cloud_first'));
test('not sure what happened: the bin is checked', () => {
  for (const where of OPTIONS.where.filter((w) => w !== 'not_sure')) assert.ok(ids(odds({ what_happened: 'not_sure', where })).includes('check_bin'), where);
});
test('phone backups are restored whole', () => assert.match(text(odds({ what_happened: 'bin_emptied', where: 'iphone_ipad', backup: 'yes' })), /replaces/));
test('a reset phone is not sent to Recently Deleted', () => assert.doesNotMatch(text(odds({ what_happened: 'reset_or_reinstalled', where: 'iphone_ipad' })), /Recently Deleted/));
test('broken or wet: cloud copies first, no recovery software', () => {
  const r = odds({ what_happened: 'device_broken_or_wet', where: 'iphone_ipad', cloud: 'icloud_photos' });
  assert.ok(ids(r).includes('check_cloud')); assert.match(text(r), /don’t charge it/); assert.doesNotMatch(text(r), /clicking/);
});

test('every combination gets a sensible answer', () => {
  let n = 0;
  for (const input of combinations({ ...OPTIONS, days_since: [undefined, 0, 29, 30, 31, 90] })) {
    const r = run(input);
    const t = text(r);
    n++;
    const at = JSON.stringify(input);
    assert.ok(r.steps.length && r.headline, at);
    assert.doesNotMatch(t, NEVER, at);
    assert.equal(new Set(ids(r)).size, r.steps.length, `repeated step ${at}`);
    if (['drive_failing', 'device_broken_or_wet'].includes(input.what_happened)) assert.equal(r.odds, null, at);
    const order = ids(r);
    const stop = Math.max(order.indexOf('stop_using'), order.indexOf('unplug'));
    if (order.includes('try_recovery')) assert.ok(stop >= 0 && stop <= (r.rule === 6 ? 1 : 0), `stop first ${at}`);
    if (input.where !== 'windows_pc') assert.doesNotMatch(t, /Task Manager/, at);
    if (ids(r).includes('try_recovery')) assert.match(t, /different drive/, at);
    if (input.what_happened === 'saved_over') assert.doesNotMatch(t, /recycle bin/i, at);
    if (input.where === 'iphone_ipad') assert.doesNotMatch(t, /computer usually|Windows/, at);
    if (input.backup === 'yes' && !['drive_failing', 'device_broken_or_wet', 'saved_over'].includes(input.what_happened)) assert.equal(r.odds, 'very_good', at);
  }
  assert.ok(n > 40000, String(n));
});

test('second review: lost files', () => {
  for (const where of ['memory_card', 'usb_stick', 'external_hard_drive', 'external_ssd']) for (const days_since of [5, 60]) {
    const r = odds({ what_happened: 'bin_emptied', where, cloud: 'google_photos', days_since });
    assert.match(text(r), /may still be in Google Photos/, where);
  }
  assert.match(odds({ what_happened: 'not_sure', where: 'windows_pc', drive_type: 'ssd' }).headline, /unless it is still in the bin/);
  assert.doesNotMatch(text(odds({ what_happened: 'device_broken_or_wet', where: 'usb_stick' })), /Wi-Fi|keyboard/);
  assert.match(text(odds({ what_happened: 'reset_or_reinstalled', where: 'android' })), /the file can rarely/);
  assert.doesNotMatch(odds({ what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'ssd', cloud: 'work_or_school' }).headline, /device itself.*drive itself/);
});
