import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinations, ids, NEVER } from './helpers.mjs';
import { buildPlan, checkRefund, OPTIONS, REFUND_OPTIONS } from '../src/rules/scam-first-hour-uk.js';
import { renderAnswer } from '../src/answer.js';
import { longDate } from '../src/validate.js';

const base = { still_happening: 'neither', device: 'computer', device_owner: 'mine', other_safe_device: 'yes', nation: 'england', helping_someone: 'no' };
const plan = (what, o = {}) => buildPlan({ ...base, what_happened: [].concat(what), ...o });
const at = (r, id) => ids(r).indexOf(id);
const has = (r, id) => at(r, id) >= 0;
const stepText = (r, id) => r.steps.find((s) => s.id === id)?.text ?? '';

test('remote access while on the call: hang up, disconnect, bank', () => {
  assert.deepEqual(ids(plan('remote_access', { still_happening: 'on_the_call' })).slice(0, 3), ['hang_up', 'disconnect', 'ring_bank']);
});
test('a phone plan never mentions a computer', () => {
  assert.doesNotMatch(renderAnswer(plan('remote_access', { device: 'phone_or_tablet' })), /computer/i);
});
test('no other safe device', () => {
  const r = plan('remote_access', { other_safe_device: 'no' });
  assert.match(stepText(r, 'ring_bank'), /borrow/i);
  assert.match(stepText(r, 'ring_bank'), /branch/i);
  assert.ok(at(r, 'secure_accounts') > at(r, 'clean_device'));
  assert.match(stepText(r, 'secure_accounts'), /borrow/i);
  const p = plan('shared_password', { other_safe_device: 'no' });
  assert.equal(p.steps.find((s) => s.id === 'secure_accounts').when, 'Now');
  assert.ok(!has(p, 'clean_device'));
  assert.doesNotMatch(stepText(p, 'secure_accounts'), /wait/i);
});
test('a courier on the way comes first', () => {
  assert.equal(ids(plan('courier_coming'))[0], 'do_not_open_door');
  assert.ok(!has(plan('courier_been'), 'do_not_open_door'));
});
test('the bank is rung for everything that could cost money', () => {
  for (const w of ['installed_something', 'read_out_gift_card_codes', 'courier_coming', 'courier_been', 'paid_someone', 'moved_money_to_own_account', 'shared_card_details', 'shared_bank_login', 'something_else_or_not_sure', 'remote_access']) assert.ok(has(plan(w), 'ring_bank'), w);
  for (const w of ['opened_link_only', 'shared_password', 'sent_identity_documents']) {
    assert.ok(!has(plan(w), 'ring_bank'), w);
    assert.match(renderAnswer(plan(w)), /bank/i, `${w} still says when to ring`);
  }
  assert.ok(has(plan(['shared_password', 'sent_identity_documents']), 'ring_bank'));
  assert.ok(at(plan('read_out_gift_card_codes'), 'ring_card_company') < at(plan('read_out_gift_card_codes'), 'report'));
});
test('a work laptop is left to IT', () => {
  const r = plan('remote_access', { device_owner: 'work_or_school' });
  assert.ok(has(r, 'tell_work_it'));
  assert.match(stepText(r, 'clean_device'), /leave it to/i);
  assert.doesNotMatch(renderAnswer(r), /factory reset|run a full|wipe it\b(?!.*leave)/i);
  assert.equal(r.service, undefined);
});
test('each nation gets its own numbers', () => {
  const s = renderAnswer(plan('paid_someone', { nation: 'scotland' }));
  assert.match(s, /\b101\b/); assert.doesNotMatch(s, /0300 123 2040/); assert.match(s, /0800 160 1985/);
  assert.match(renderAnswer(plan('paid_someone', { nation: 'wales' })), /0300 123 2040/);
  assert.match(renderAnswer(plan('paid_someone', { nation: 'northern_ireland' })), /028 9024 3133/);
  const n = renderAnswer(plan('paid_someone', { nation: 'not_sure' }));
  for (const x of ['0300 123 2040', '0800 160 1985', '028 7137 0086']) assert.ok(n.includes(x), x);
});
test('link opened only: no bank, no reset, no report', () => {
  const r = plan('opened_link_only');
  assert.ok(!has(r, 'report'));
  assert.doesNotMatch(renderAnswer(r), /factory reset|wipe/i);
});
test('not sure while connected is disconnected', () => assert.ok(has(plan('something_else_or_not_sure', { still_happening: 'still_connected' }), 'disconnect')));

test('a connected scammer always means the bank, a report and another device', () => {
  for (const w of OPTIONS.what_happened) for (const still_happening of ['still_connected', 'both']) for (const device of OPTIONS.device) {
    const r = plan(w, { still_happening, device, other_safe_device: 'no' });
    for (const id of ['ring_bank', 'report', 'disconnect', 'clean_device']) assert.ok(has(r, id), `${w} ${device} ${id}`);
    assert.ok(at(r, 'secure_accounts') > at(r, 'clean_device'));
  }
});
test('not sure if they are still connected: the device is not trusted', () => {
  const r = plan('shared_password', { still_happening: 'not_sure', other_safe_device: 'no' });
  assert.doesNotMatch(renderAnswer(r), /hasn’t been in it/);
  assert.ok(at(r, 'secure_accounts') > at(r, 'clean_device'));
  assert.doesNotMatch(renderAnswer(plan('something_else_or_not_sure', { device: 'phone_or_tablet' })), /do a factory reset/);
});
test('nobody is sent out to meet a courier', () => {
  const t = renderAnswer(plan('courier_coming', { device: 'none', other_safe_device: 'no', still_happening: 'on_the_call' }));
  assert.doesNotMatch(t, /branch/); assert.match(t, /stay indoors/i); assert.match(t, /landline once the line is clear/);
});
test('a courier scam with no device involved is not told to disconnect one', () => assert.ok(!has(plan('courier_coming', { still_happening: 'not_sure', device: 'none' }), 'disconnect')));
test('details that matter', () => {
  assert.ok(has(plan('shared_bank_login'), 'secure_accounts'));
  assert.match(stepText(plan('shared_password'), 'secure_accounts'), /password you gave away/);
  assert.match(stepText(plan('moved_money_to_own_account'), 'ring_bank'), /both banks/i);
  assert.match(stepText(plan('remote_access', { device_owner: 'someone_elses' }), 'clean_device'), /owner/);
  assert.match(stepText(plan('remote_access', { device: 'phone_or_tablet' }), 'clean_device'), /sign-in codes/);
  assert.match(stepText(plan('paid_someone', { nation: 'northern_ireland' }), 'report'), /24 hours.*vulnerable/);
  for (const w of OPTIONS.what_happened) assert.ok(has(plan(w), 'watch_recovery_scams'), w);
});

test('every plan holds together', () => {
  const singles = OPTIONS.what_happened.map((w) => [w]);
  const pairs = OPTIONS.what_happened.flatMap((a, i) => OPTIONS.what_happened.slice(i + 1).map((b) => [a, b]));
  const { what_happened: _, ...rest } = OPTIONS;
  let n = 0;
  for (const what_happened of [...singles, ...pairs, OPTIONS.what_happened]) {
    for (const o of combinations(rest)) {
      const input = { what_happened, ...o };
      const r = buildPlan(input);
      const where = JSON.stringify(input);
      const order = ids(r);
      n++;
      assert.equal(new Set(order).size, order.length, where);
      assert.equal(order.at(-1), 'get_support', where);
      assert.match(r.alert, /999/, where);
      const rank = { Now: 0, Today: 1, 'This week': 2, 'Any time': 3 };
      const whens = r.steps.map((s) => rank[s.when]);
      assert.deepEqual(whens, [...whens].sort((a, b) => a - b), where);
      if (n % 7 === 0) {
        const t = renderAnswer(r);
        assert.doesNotMatch(t, NEVER, where);
        assert.match(t, /not your fault|not their fault/, where);
        if (r.service) assert.match(r.service, /never ask for remote access/i, where);
        if (input.device_owner === 'work_or_school') assert.doesNotMatch(t, /factory reset/i, where);
      }
    }
  }
  assert.ok(n > 50000, String(n));
});

const today = '2026-12-22';
const refund = (o) => checkRefund({ who_paid: 'i_did', how_paid: 'uk_bank_transfer', went_to: 'someone_else', ...o }, today);

test('refund deadlines', () => {
  const a = refund({ last_payment: '2026-12-22' });
  assert.equal(a.deadline, '2028-01-22'); assert.equal(a.status, 'open'); assert.equal(a.rule, 7);
  const b = refund({ last_payment: '2025-01-31' });
  assert.equal(b.deadline, '2026-02-28'); assert.equal(b.status, 'passed');
  assert.match(renderAnswer(b), /Ombudsman/); assert.match(renderAnswer(b), /today/);
  assert.equal(refund({ last_payment: '2025-11-22' }).status, 'last_day');
  assert.equal(refund({ first_payment: '2025-10-22', last_payment: '2026-11-22' }).status, 'open');
  assert.equal(refund({ last_payment: '2024-10-06' }).rule, 6);
  assert.equal(refund({ last_payment: '2024-10-07' }).rule, 7);
  assert.match(renderAnswer(refund({ first_payment: '2024-09-01', last_payment: '2025-12-20' })), /before 7 October 2024/);
});
test('someone else paid: counted from the first payment', () => {
  const r = refund({ who_paid: 'someone_else', how_paid: 'debit_card', first_payment: '2025-10-01', last_payment: '2026-11-01' });
  assert.equal(r.rule, 1); assert.equal(r.deadline, '2026-11-01'); assert.equal(r.status, 'passed_for_first');
  assert.match(renderAnswer(r), /1 November 2026/);
  assert.doesNotMatch(renderAnswer(r), /chargeback/i);
});
test('not sure who paid: both outcomes, earlier deadline', () => {
  const r = refund({ who_paid: 'not_sure', first_payment: '2026-01-10', last_payment: '2026-03-10' });
  assert.equal(r.deadline, '2027-02-10');
  const t = renderAnswer(r);
  assert.match(t, /not sure I authorised this payment/); assert.match(t, /£85,000/);
});
test('no 13-month date for gift cards, cash or credit cards', () => {
  for (const how_paid of ['gift_card', 'cash', 'credit_card', 'payment_app']) for (const who_paid of ['someone_else', 'not_sure']) {
    const r = refund({ who_paid, how_paid, last_payment: '2026-12-01' });
    assert.equal(r.deadline, undefined, `${who_paid} ${how_paid}`);
    assert.doesNotMatch(renderAnswer(r), /January 2028/);
  }
  const c = renderAnswer(refund({ who_paid: 'not_sure', how_paid: 'credit_card', last_payment: '2026-12-01' }));
  assert.match(c, /chargeback/i); assert.match(c, /Section 75/);
});
test('payment apps and the older refund code', () => {
  assert.match(renderAnswer(refund({ how_paid: 'payment_app' })), /in the app/);
  assert.match(renderAnswer(refund({ last_payment: '2023-05-01' })), /voluntary/);
  assert.doesNotMatch(renderAnswer(refund({ last_payment: '2018-05-01' })), /voluntary/);
  assert.match(refund({ last_payment: '2026-12-01' }).headline, /^Ring your bank today/);
});
test('a first date after the last is refused', () => assert.throws(() => refund({ first_payment: '2026-02-01', last_payment: '2026-01-01' }), /before/));
test('money moved to my own account or crypto', () => {
  for (const went_to of ['my_own_account', 'crypto_wallet']) {
    const r = refund({ went_to, last_payment: '2026-12-01' });
    assert.equal(r.rule, 3); assert.equal(r.deadline, undefined);
    assert.doesNotMatch(renderAnswer(r), /£85,000|13 months/);
    assert.equal(r.status, 'no_set_deadline');
  }
});
test('every refund combination', () => {
  let n = 0;
  for (const input of combinations({ ...REFUND_OPTIONS, first_payment: [undefined, '2024-09-01', '2026-10-01'], last_payment: [undefined, '2024-10-06', '2024-10-07', '2025-11-22', '2026-12-22'] })) {
    let r;
    try { r = checkRefund(input, today); } catch (e) { assert.ok(input.first_payment > input.last_payment, e.stack); continue; }
    n++;
    const t = renderAnswer(r);
    const where = JSON.stringify(input);
    assert.ok(r.steps.length, where);
    assert.match(t, /Ombudsman/, where);
    assert.doesNotMatch(t, /undefined|\[object|guaranteed|you will get/i, where);
    if (t.includes('£100') && t.includes('may keep')) assert.match(t, /vulnerable/, where);
    if ([4, 7].includes(r.rule)) assert.match(t, /genuine trader/, where);
    if (input.last_payment && !input.first_payment && r.deadline && input.who_paid !== 'i_did') assert.match(t, /earlier payment/i, where);
    if (r.deadline) assert.match(t, new RegExp(longDate(r.deadline)), where);
  }
  assert.ok(n > 500);
});

test('second review: scam plans', () => {
  assert.ok(has(plan('moved_money_to_own_account', { still_happening: 'not_sure', device: 'not_sure' }), 'disconnect'));
  const o = plan('remote_access', { device_owner: 'someone_elses' });
  assert.equal(o.steps.find((s) => s.id === 'tell_owner').when, 'Now');
  assert.match(stepText(plan(['courier_coming', 'remote_access'], { device: 'phone_or_tablet', other_safe_device: 'no' }), 'ring_bank'), /landline once the line is clear/);
});
test('second review: refunds', () => {
  const cash = refund({ who_paid: 'someone_else', how_paid: 'cash', last_payment: '2026-12-01' });
  assert.match(renderAnswer(cash), /cash machine.*13 months/s);
  assert.match(renderAnswer(refund({ went_to: 'my_own_account', last_payment: '2026-12-01' })), /then went to someone else/);
  const app = renderAnswer(refund({ who_paid: 'not_sure', how_paid: 'payment_app' }));
  assert.doesNotMatch(app, /Say you didn’t make it/); assert.match(app, /fake ones/);
  assert.match(renderAnswer(refund({ who_paid: 'someone_else', first_payment: '2025-10-22', last_payment: '2025-11-22' })), /last one is today/);
  assert.ok(refund({ how_paid: 'payment_app', went_to: 'crypto_wallet' }).steps.some((s) => s.id === 'report_in_app'));
  assert.equal(renderAnswer(refund({ last_payment: '2023-01-01' })).match(/formal complaint/g).length, 1);
});
