// British House Wi-Fi Planner: estimates the signal in each room from the walls,
// floors and distance in the way. Losses are in dB at [2.4 GHz, 5 GHz].
import { FACTS } from '../facts.js';
import { InputError } from '../validate.js';
import { TOWNS, serviceLine } from '../business.js';

export const OPTIONS = {
  home: ['house', 'flat', 'not_sure'],
  built: ['before_1945', '1945_to_1979', '1980_onwards', 'not_sure'],
  wall_type: ['plasterboard', 'brick', 'double_brick', 'block', 'stone', 'not_sure'],
};
export const ROOMS = ['living_room', 'dining_room', 'kitchen', 'hall', 'landing', 'utility_room', 'bathroom', 'main_bedroom', 'bedroom_2', 'bedroom_3', 'bedroom_4', 'bedroom_5', 'study', 'loft_room', 'cellar', 'conservatory', 'porch', 'garage', 'garden_office', 'other_1', 'other_2', 'other_3'];

// Our own working figures. No published source was found for these.
const OUTSIDE_WALL = [15, 25];
const LOSS_AT_1M = [40.2, 47.3]; // free space at 2.44 and 5.5 GHz
const FURNITURE = 10;
const METRES_PER_WALL = 3;
const METRES_PER_FLOOR = 2.7;

const TYPICAL = {
  before_1945: ['brick', 'Homes built before 1945 often have single brick inside walls, but some are plastered stud. Tap a wall: hollow means stud, and the signal will be better.'],
  '1945_to_1979': ['block', 'Homes from 1945 to 1979 often have block inside walls, but many are brick or stud. Tap a wall: hollow means stud, and the signal will be better.'],
  '1980_onwards': ['plasterboard', 'Homes built since 1980 often have plasterboard inside walls, but the main ones are often block. Tap a wall: solid means block, and the signal will be weaker.'],
  not_sure: ['block', 'The more cautious wall, block, was assumed. Tap a wall: hollow means stud, and the signal will be better.'],
};
const WALL_NAMES = { plasterboard: 'plasterboard', brick: 'single brick', double_brick: 'double brick', block: 'block', stone: 'thick stone' };
const WALL_FACTS = { plasterboard: 'wall_plasterboard', brick: 'wall_brick', double_brick: 'wall_double_brick', block: 'wall_block', stone: 'wall_stone' };

const RATINGS = ['strong', 'good', 'weak', 'likely_dead_spot'];
const RATING_WORDS = { strong: 'Strong', good: 'Good', weak: 'Weak', likely_dead_spot: 'Likely dead spot' };
const isPoor = (r) => RATINGS.indexOf(r.rating) >= 2;
const nameOf = (id) => { const s = id.replace('other_', 'other_room_').replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
// How a room reads in the middle of a sentence.
const the = (id) => (/_\d$/.test(id) ? nameOf(id).toLowerCase() : `the ${id.replace(/_/g, ' ')}`);
const inThe = (id) => (id === 'landing' ? 'on the landing' : `in ${the(id)}`);
const isGarden = (r) => r.garden_building === 'yes' || r.room === 'garden_office';
const join = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

function house({ home, built, wall_type: wall }) {
  const unsureHome = home === 'not_sure' ? ['Concrete floors were assumed, to be cautious. With timber floors, rooms upstairs will be better.'] : [];
  const known = wall !== 'not_sure';
  const type = known ? wall : TYPICAL[built][0];
  const floor = home === 'house' ? 'timber' : 'concrete';
  return { type, floor, known, wallLoss: FACTS[WALL_FACTS[type]].value, floorLoss: FACTS[`floor_${floor}`].value, notes: [...(known ? [] : [TYPICAL[built][1]]), ...unsureHome], sources: [WALL_FACTS[type], `floor_${floor}`] };
}

function rate(h, r) {
  const garden = isGarden(r);
  if (garden && r.distance_m === undefined) throw new InputError(`${nameOf(r.room)} is a separate building, so it needs distance_m: roughly how many metres it is from the router.`);
  const metres = Math.max(1, r.distance_m ?? Math.hypot(METRES_PER_WALL * Math.max(1, r.walls), METRES_PER_FLOOR * r.floors));
  const foil = r.foil === 'yes' || r.foil === 'not_sure';
  const [signal_2_4, signal_5] = [0, 1].map((band) => Math.round(
    FACTS.router_power.value[band] - LOSS_AT_1M[band] - 20 * Math.log10(metres) - FURNITURE
    - r.walls * h.wallLoss[band] - r.floors * h.floorLoss[band]
    - (foil ? FACTS.foil.value[band] : 0) - (garden ? 2 * OUTSIDE_WALL[band] : 0),
  ));
  const rating = signal_5 >= -60 ? 'strong' : signal_5 >= -67 ? 'good' : signal_2_4 >= -70 ? 'weak' : 'likely_dead_spot';
  // How far the figure is from the nearest line between two ratings.
  const margin = Math.min(Math.abs(signal_5 + 60), Math.abs(signal_5 + 67), ...(signal_5 < -67 ? [Math.abs(signal_2_4 + 70)] : []));
  const sure = foil || garden || margin < 4 ? 'low' : 'medium';
  return { room: r.room, garden, foil, foil_guessed: r.foil === 'not_sure', signal_2_4, signal_5, rating, sure };
}

function checkRooms(rooms) {
  if (new Set(rooms.map((r) => r.room)).size !== rooms.length) throw new InputError('List each room only once. Use other_1, other_2 or other_3 for extra rooms.');
}

const table = (rooms) => ['| Room | Wi-Fi | How sure |', '| --- | --- | --- |', ...rooms.map((r) => `| ${nameOf(r.room)} | ${RATING_WORDS[r.rating]} | ${r.sure === 'low' ? 'Low' : 'Medium'} |`)].join('\n');

const PHONE = 'If a home phone or pendant alarm is plugged into the router, make sure it still works after any move.';

const PLACING = 'Keep it in the open, off the floor, and away from microwaves, cordless phones, radiators and fish tanks.';

function advise(rooms) {
  const garden = rooms.filter((r) => isPoor(r) && r.garden);
  const inside = rooms.filter((r) => isPoor(r) && !r.garden);
  const fixes = [];
  const steps = [];
  if (garden.length) {
    fixes.push('garden_cable');
    steps.push({ id: 'garden_cable', title: `Run a network cable to ${join(garden.map((r) => the(r.room)))}`, text: 'Put a Wi-Fi access point on the end of it. If a cable isn’t possible, try a mesh unit by the nearest window, but expect it to be slower.' });
  }
  if (inside.length === 1) {
    fixes.push('move_or_add_one');
    steps.push({ id: 'move_or_add_one', title: `Try moving the router closer to ${the(inside[0].room)}`, text: `Moving it is free, so try that first. ${PLACING} If that makes another room worse, put it back and add one access point or mesh unit instead. ${PHONE}` });
  } else if (inside.length > 1) {
    fixes.push('mesh');
    steps.push({ id: 'try_central_spot', title: 'Try the router in a more central spot first', text: `It is free, and may be enough. ${PLACING} ${PHONE}` });
    steps.push({ id: 'mesh', title: 'If that isn’t enough, use a mesh Wi-Fi kit', text: `More than one room is weak: ${join(inside.map((r) => the(r.room)))}. Put the extra units about halfway to the weak rooms, not in them, because each unit needs a good signal to pass on.` });
  }
  if (!fixes.length) {
    fixes.push('none');
    steps.push({ id: 'none', title: 'Don’t buy anything yet', text: 'The walls and distance shouldn’t be a problem. If Wi-Fi is still slow, test the broadband next to the router first.' });
  }
  return { fixes, steps };
}

const COMMON_NOTES = [
  'This is an estimate, about 8 to 10 dB either way. It has not been tested against readings from real British homes.',
  'A room near the line between two ratings could be one better or worse, sometimes two.',
];
const houseLine = (h) => `Worked out for ${WALL_NAMES[h.type]} inside walls and ${h.floor} floors.`;
const foilNote = (rooms) => [
  ...(rooms.some((r) => r.foil) ? ['Foil varies a lot. Tests found losses from about 5 to over 40 dB, and 20 was used here.'] : []),
  ...(rooms.some((r) => r.room === 'garage' && !r.garden) ? ['The garage was treated as part of the house. If it stands on its own, say so, because its Wi-Fi will be much weaker.'] : []),
  ...(rooms.some((r) => r.foil_guessed) ? ['Where you weren’t sure about foil, it was counted. Without foil that room will be better.'] : []),
];
const SOURCES = ['router_power', 'signal_levels'];
const help = () => serviceLine(`It sets up mesh Wi-Fi on home visits in ${TOWNS}.`, '/computer-repair-services/');

export function predictWeakRooms(input) {
  checkRooms(input.rooms);
  const h = house(input);
  const rooms = input.rooms.map((r) => rate(h, r));
  const poor = rooms.filter(isPoor);
  const { fixes, steps } = advise(rooms);
  return {
    headline: poor.length ? `${poor.length === 1 ? 'One room is' : `${poor.length} rooms are`} likely to have weak Wi-Fi: ${join(poor.map((r) => the(r.room)))}` : 'Every room you listed should have usable Wi-Fi',
    reason: houseLine(h), table: table(rooms), rooms, fixes, steps,
    notes: [...COMMON_NOTES, ...h.notes, ...foilNote(rooms)],
    sources: [...h.sources, ...(rooms.some((r) => r.foil) ? ['foil'] : []), ...SOURCES],
    service: poor.length ? help() : undefined,
  };
}

export function compareSpots(input) {
  const { spots } = input;
  if (new Set(spots.map((s) => s.spot)).size !== spots.length) throw new InputError('List each router spot only once.');
  spots.forEach((s) => checkRooms(s.rooms));
  const key = (s) => s.rooms.map((r) => `${r.room}:${isGarden(r)}`).sort().join();
  if (spots.some((s) => key(s) !== key(spots[0]))) throw new InputError('Every router spot must list the same rooms, with the same garden buildings, so they can be compared.');
  const h = house(input);
  const ranking = spots.map((s, order) => {
    const rooms = s.rooms.map((r) => rate(h, r));
    return {
      spot: s.spot, rooms, order,
      worst: Math.max(...rooms.map((r) => RATINGS.indexOf(r.rating))),
      poor: rooms.filter(isPoor).length,
      average: rooms.reduce((sum, r) => sum + r.signal_5, 0) / rooms.length,
    };
  }).sort((a, b) => a.worst - b.worst || a.poor - b.poor || b.average - a.average || a.order - b.order);
  const best = ranking[0];
  const second = ranking[1];
  const close = best.worst === second.worst && best.poor === second.poor;
  const { fixes, steps } = advise(best.rooms);
  const all = ranking.flatMap((s) => s.rooms);
  const lines = ranking.map((s, i) => `| ${i + 1} | ${nameOf(s.spot)} | ${RATING_WORDS[RATINGS[s.worst]]} | ${s.poor} of ${s.rooms.length} |`);
  return {
    headline: `Best spot: ${the(best.spot)}${close ? ', but it is close' : ''}`,
    reason: `${houseLine(h)}${close ? ' The top two spots rate about the same, so pick whichever is easier.' : ''}`,
    table: [['| Rank | Router spot | Worst room | Weak rooms |', '| --- | --- | --- | --- |', ...lines].join('\n'), `With the router ${inThe(best.spot)}:`, table(best.rooms)].join('\n\n'),
    ranking, fixes,
    steps: [
      { id: 'move_router', title: `Put the router ${inThe(best.spot)}`, text: `${PLACING} It needs to reach the broadband socket, so check the cable first. ${PHONE}` },
      ...(fixes[0] === 'none' ? [] : steps.filter((s) => s.id !== 'try_central_spot').map((s) => (s.id === 'mesh' ? { ...s, title: 'If those rooms are still weak, use a mesh Wi-Fi kit' } : s.id === 'move_or_add_one' ? { id: 'add_one', title: `Add one access point or mesh unit for ${the(best.rooms.find((r) => isPoor(r) && !r.garden).room)}`, text: 'It is still likely to be weak from the best spot you listed.' } : s))),
    ],
    notes: [...COMMON_NOTES, ...h.notes, ...foilNote(all)],
    sources: [...h.sources, ...(all.some((r) => r.foil) ? ['foil'] : []), ...SOURCES],
    service: best.poor ? help() : undefined,
  };
}
