import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinations, NEVER } from './helpers.mjs';
import { predictWeakRooms as predict, compareSpots, OPTIONS } from '../src/rules/british-house-wifi-planner.js';
import { renderAnswer } from '../src/answer.js';

const room = (walls, floors, o = {}) => ({ room: 'living_room', walls, floors, foil: 'no', garden_building: 'no', ...o });
const home = (o = {}) => ({ home: 'house', built: 'before_1945', wall_type: 'not_sure', ...o });
const one = (h, r) => predict({ ...home(h), rooms: [r] }).rooms[0];

test('the worked examples', () => {
  const cases = [
    [{}, room(1, 0), -45, -51, 'strong'],
    [{}, room(2, 0), -56, -64, 'good'],
    [{}, room(3, 1), -70, -82, 'weak'],
    [{}, room(1, 2, { foil: 'yes' }), -81, -91, 'likely_dead_spot'],
    [{ home: 'flat', built: '1945_to_1979' }, room(2, 0), -58, -70, 'weak'],
    [{ built: '1980_onwards' }, room(1, 0, { garden_building: 'yes', distance_m: 15 }), -87, -113, 'likely_dead_spot'],
  ];
  for (const [h, r, s24, s5, rating] of cases) {
    const x = one(h, r);
    assert.deepEqual([x.signal_2_4, x.signal_5, x.rating], [s24, s5, rating], JSON.stringify([h, r]));
  }
});
test('more walls, floors or distance never help', () => {
  for (const wall_type of OPTIONS.wall_type) for (const h of OPTIONS.home) for (let w = 0; w < 6; w++) for (let f = 0; f < 4; f++) {
    const a = one({ wall_type, home: h }, room(w, f));
    for (const worse of [room(w + 1, f), room(w, f + 1), room(w, f, { foil: 'yes' }), room(w, f, { distance_m: 40 })]) {
      const b = one({ wall_type, home: h }, worse);
      assert.ok(b.signal_5 <= a.signal_5 && b.signal_2_4 <= a.signal_2_4);
    }
  }
});
test('a garden building needs a distance', () => assert.throws(() => one({}, room(1, 0, { garden_building: 'yes' })), /distance/));
test('the same room twice is refused', () => assert.throws(() => predict({ ...home(), rooms: [room(1, 0), room(2, 0)] }), /once/));
test('foil on one room leaves the others alone', () => {
  const r = predict({ ...home(), rooms: [room(1, 0), room(1, 1, { room: 'loft_room', foil: 'yes' })] });
  assert.equal(r.rooms[0].signal_5, -51);
});
test('the cheapest fix that fits', () => {
  const fix = (...rooms) => predict({ ...home(), rooms }).fixes;
  const weak = (name) => room(3, 1, { room: name });
  const garden = room(1, 0, { room: 'garden_office', garden_building: 'yes', distance_m: 15 });
  assert.deepEqual(fix(room(1, 0)), ['none']);
  assert.deepEqual(fix(room(1, 0), weak('bedroom_2')), ['move_or_add_one']);
  assert.deepEqual(fix(weak('bedroom_2'), weak('bedroom_3')), ['mesh']);
  assert.deepEqual(fix(room(1, 0), garden), ['garden_cable']);
  assert.deepEqual(fix(weak('bedroom_2'), garden), ['garden_cable', 'move_or_add_one']);
  assert.match(renderAnswer(predict({ ...home(), rooms: [weak('bedroom_2')] })), /pendant alarm/);
});
test('a garden office is a garden building even if nobody says so', () => {
  assert.throws(() => one({}, room(1, 0, { room: 'garden_office' })), /distance/);
  assert.equal(one({}, room(1, 0, { room: 'garden_office', distance_m: 15 })).rating, 'likely_dead_spot');
});
test('free changes come before buying mesh', () => {
  const r = predict({ ...home(), rooms: [room(3, 1, { room: 'bedroom_2' }), room(3, 1, { room: 'bedroom_3' })] });
  assert.deepEqual(r.steps.map((s) => s.id), ['try_central_spot', 'mesh']);
});
test('not sure about foil counts it, and says so', () => {
  assert.equal(one({}, room(1, 0, { foil: 'not_sure' })).signal_5, one({}, room(1, 0, { foil: 'yes' })).signal_5);
  assert.match(renderAnswer(predict({ ...home(), rooms: [room(1, 0, { foil: 'not_sure' })] })), /weren’t sure about foil/);
});
test('how sure: lower near a line between ratings, and with foil or gardens', () => {
  assert.equal(one({}, room(1, 0)).sure, 'medium');
  assert.equal(one({}, room(2, 0)).sure, 'low');
  assert.equal(one({}, room(1, 0, { foil: 'yes' })).sure, 'low');
});
test('plain words: no dBm, and room names read properly', () => {
  const t = renderAnswer(predict({ ...home(), rooms: [room(3, 1, { room: 'bedroom_2' })] }));
  assert.doesNotMatch(t.split('## Good to know')[0], /dBm/); assert.match(t, /closer to bedroom 2/);
});
test('spots are ranked as described', () => {
  const spot = (name, ...rooms) => ({ spot: name, rooms });
  const k = (w, f = 0) => room(w, f, { room: 'kitchen' });
  const b = (w, f = 0) => room(w, f, { room: 'main_bedroom' });
  const rank = (...spots) => compareSpots({ ...home(), spots }).ranking.map((s) => s.spot);
  assert.deepEqual(rank(spot('living_room', k(1), b(3, 1)), spot('hall', k(2), b(2))), ['hall', 'living_room']); // worst rating
  assert.deepEqual(rank(spot('living_room', k(3, 1), b(3, 1)), spot('hall', k(1), b(3, 1))), ['hall', 'living_room']); // fewer weak rooms
  assert.deepEqual(rank(spot('living_room', k(2), b(2)), spot('hall', k(1), b(2))), ['hall', 'living_room']); // better average
  assert.deepEqual(rank(spot('living_room', k(1), b(2)), spot('hall', k(2), b(1))), ['living_room', 'hall']); // order given
  assert.throws(() => compareSpots({ ...home(), spots: [spot('hall', k(1)), spot('living_room', b(1))] }), /same rooms/);
  assert.throws(() => compareSpots({ ...home(), spots: [spot('hall', k(1)), spot('hall', k(1))] }), /once/);
});
test('every combination gets a clear answer', () => {
  let n = 0;
  for (const c of combinations({ ...OPTIONS, walls: [0, 1, 4, 10], floors: [0, 1, 5], distance_m: [undefined, 1, 15, 100], foil: ['yes', 'no', 'not_sure'], garden_building: ['yes', 'no'] })) {
    const { home: h, built, wall_type, ...r } = c;
    if (r.garden_building === 'yes' && !r.distance_m) continue;
    const a = predict({ home: h, built, wall_type, rooms: [{ room: 'study', ...r }] });
    n++;
    const t = renderAnswer(a);
    assert.match(t, /estimate/i);
    assert.doesNotMatch(t, NEVER, JSON.stringify(c));
    assert.equal(a.fixes[0] === 'none', ['strong', 'good'].includes(a.rooms[0].rating));
  }
  assert.ok(n > 10000, String(n));
});

test('second review: extra rooms are named the same everywhere', () => {
  const t = renderAnswer(predict({ ...home(), rooms: [room(3, 1, { room: 'other_1' })] }));
  assert.match(t, /: other room 1/); assert.match(t, /\| Other room 1 \|/);
});
