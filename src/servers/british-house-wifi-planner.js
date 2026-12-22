import * as z from 'zod';
import { choice, missing, optionalChoice, wholeNumber } from '../validate.js';
import { OPTIONS, ROOMS, predictWeakRooms, compareSpots } from '../rules/british-house-wifi-planner.js';

const room = z.strictObject({
  room: choice(ROOMS, 'Room name. Use other_1, other_2 or other_3 for anything not listed'),
  walls: wholeNumber(0, 10, 'Walls between this room and the router, inside the main building. Count the wall into a porch, conservatory or attached garage. Leave out the outside walls of a separate building'),
  floors: wholeNumber(0, 5, 'Floors between this room and the router, up or down'),
  distance_m: wholeNumber(1, 100, 'Straight-line distance from the router in whole metres. Needed for a garden building, otherwise optional').optional(),
  foil: optionalChoice(['yes', 'no', 'not_sure'], 'Foil-backed insulation between this room and the router, common in loft conversions', 'no'),
  garden_building: optionalChoice(['yes', 'no'], 'Yes for a separate building, such as a detached garage. garden_office always counts as one', 'no'),
});
const rooms = z.array(room, { error: missing('Send a list of rooms, each with room, walls and floors.') }).min(1, 'List at least one room.').max(20, 'List up to 20 rooms.').describe('Rooms to check');
// "1930s", "60s", 1985, "Victorian" and "new build" all find their era.
export function eraOf(word) {
  if (/victorian|edwardian|georgian|tudor|pre_war|pre_1945|before_1945/.test(word)) return 'before_1945';
  if (/new|modern/.test(word)) return '1980_onwards';
  const found = word.match(/^(\d{4})s?$/)?.[1] ?? (/^\d0s$/.test(word) ? `19${word.slice(0, 2)}` : undefined);
  if (word === '1945_1979') return '1945_to_1979';
  if (!found) return undefined;
  return Number(found) < 1945 ? 'before_1945' : Number(found) < 1980 ? '1945_to_1979' : '1980_onwards';
}
const tidy = {
  aliases: {
    built: eraOf,
    home: { semi: 'house', semi_detached: 'house', semi_detached_house: 'house', detached: 'house', detached_house: 'house', terrace: 'house', terraced: 'house', terraced_house: 'house', bungalow: 'house', cottage: 'house', maisonette: 'flat', apartment: 'flat' },
    wall_type: { stud: 'plasterboard', single_brick: 'brick', breeze_block: 'block', concrete_block: 'block' },
    room: { loft: 'loft_room', attic: 'loft_room', office: 'study', lounge: 'living_room', front_room: 'living_room', sitting_room: 'living_room', hallway: 'hall', bedroom: 'main_bedroom', bedroom_1: 'main_bedroom', master_bedroom: 'main_bedroom', back_bedroom: 'bedroom_2', shed: 'garden_office', summer_house: 'garden_office', basement: 'cellar' },
    spot: { lounge: 'living_room', front_room: 'living_room', sitting_room: 'living_room', hallway: 'hall', office: 'study', loft: 'loft_room' },
  },
};

const home = {
  home: choice(OPTIONS.home, 'House or flat. This sets the type of floor'),
  built: choice(OPTIONS.built, 'When the home was built'),
  wall_type: optionalChoice(OPTIONS.wall_type, 'What most inside walls are made of, if known'),
};

export default {
  slug: 'british-house-wifi-planner',
  title: 'British House Wi-Fi Planner',
  description: 'Which rooms will get weak Wi-Fi in a British house, and where to put the router or mesh units.',
  version: '1.0.0',
  instructions: 'For someone at home in the UK planning where to put a router or whether to buy mesh Wi-Fi. Ask what the home is, roughly when it was built, and how many walls and floors are between the router and each room. Say it is an estimate. Suggest free changes before anything that costs money.',
  tools: [
    {
      name: 'predict_weak_rooms',
      title: 'Predict weak rooms',
      description: 'Estimates the Wi-Fi in each room of a British home from the walls and floors in the way, rates it strong, good, weak or likely dead spot, and gives the cheapest fix likely to work.',
      schema: z.strictObject({ ...home, rooms }),
      tidy,
      run: predictWeakRooms,
    },
    {
      name: 'compare_router_spots',
      title: 'Compare router spots',
      description: 'Ranks two to four places the router could go in a British home, best first. Every spot must list the same rooms.',
      schema: z.strictObject({
        ...home,
        spots: z.array(z.strictObject({ spot: choice(ROOMS, 'Room the router would go in'), rooms }), { error: missing('Send a list of two to four router spots, each with spot and rooms.') })
          .min(2, 'Send at least two router spots.').max(4, 'Send up to four router spots.').describe('Router spots to compare, each with the walls and floors to every room from there'),
      }),
      tidy,
      run: compareSpots,
    },
  ],
};
