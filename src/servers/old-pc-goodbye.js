import * as z from 'zod';
import { choice, choices, optionalChoice, wholeNumber } from '../validate.js';
import { ACCOUNTS, OPTIONS, buildChecklist, recyclingRoute } from '../rules/old-pc-goodbye.js';

export default {
  slug: 'old-pc-goodbye',
  title: 'Old PC Goodbye',
  description: 'Selling, donating or recycling an old PC or Mac? Back up, sign out, wipe and recycle, in order.',
  version: '1.0.0',
  instructions: 'For someone in the UK getting rid of an old home computer. Ask whose computer it is, whether it starts, which system it runs and whether the files are backed up before giving any wipe steps. If the answer is a stop, give only the stop: do not add wipe steps of your own. Use not_sure rather than guessing. Never ask for passwords or recovery keys.',
  tools: [
    {
      name: 'build_goodbye_checklist',
      title: 'Build goodbye checklist',
      description: 'An ordered checklist for selling, donating, giving away or recycling an old Windows PC or Mac: back up, sign out, wipe and hand over. Gives a clear stop instead if wiping would be wrong or unsafe.',
      schema: z.strictObject({
        owner: choice(OPTIONS.owner, 'Whose computer it is. Use someone_who_died until the estate is settled, and inherited_estate_settled once it is and the executor agrees'),
        state: choice(OPTIONS.state, 'Its condition. dead_screen means it runs but shows nothing. wont_start means it powers on but Windows or macOS does not load'),
        system: choice(OPTIONS.system, 'Windows or macOS version. Use other_or_not_sure for Linux or anything else'),
        mac_type: optionalChoice(OPTIONS.mac_type, 'Kind of Mac. Ignored for Windows'),
        plan: optionalChoice(OPTIONS.plan, 'What they want to do with it'),
        backed_up: optionalChoice(OPTIONS.backed_up, 'Whether every file they want is safely copied somewhere else'),
        swollen_battery: optionalChoice(OPTIONS.swollen_battery, 'Whether the battery or case is swollen, bulging or damaged. Use no for a desktop', 'not_sure'),
        accounts: choices(ACCOUNTS, 'Accounts and paid apps in use on it', { alone: ['none', 'not_sure'] }).default(['not_sure']),
      }),
      tidy: {
        lists: ['accounts'],
        aliases: {
          owner: { me: 'mine', self: 'mine', dad: 'relative_or_friend', mum: 'relative_or_friend', parent: 'relative_or_friend', relative: 'relative_or_friend', family: 'relative_or_friend', friend: 'relative_or_friend', work: 'work_or_school', school: 'work_or_school', employer: 'work_or_school', deceased: 'someone_who_died', inherited: 'someone_who_died' },
          state: { working: 'works', broken_screen: 'dead_screen', black_screen: 'dead_screen', dead: 'wont_turn_on', wont_boot: 'wont_start' },
          system: { windows_7: 'windows_7_or_older', windows_xp: 'windows_7_or_older', windows_vista: 'windows_7_or_older', 'windows_8.1': 'windows_8', windows_8_1: 'windows_8', windows: 'windows_not_sure', mac: 'macos_not_sure', macos: 'macos_not_sure', chrome_os: 'chromebook', chromeos: 'chromebook', linux: 'other_or_not_sure', not_sure: 'other_or_not_sure', unknown: 'other_or_not_sure' },
          plan: { charity: 'donate', charity_shop: 'donate', bin: 'recycle', dispose: 'recycle', throw_away: 'recycle', gift: 'give_away', give_to_family: 'give_away', ebay: 'sell' },
        },
      },
      run: buildChecklist,
    },
    {
      name: 'find_recycling_route',
      title: 'Find recycling route',
      description: 'Which free UK recycling routes apply to an old computer, and what to check before you go.',
      schema: z.strictObject({
        buying_replacement: choice(['yes', 'no', 'not_sure'], 'Whether they are buying a new computer to replace it'),
        longest_side_cm: wholeNumber(1, 200, 'Longest side in whole centimetres, rounded up. Leave out if not known').optional(),
        swollen_battery: optionalChoice(['yes', 'no', 'not_sure'], 'Whether the battery or case is swollen, bulging or damaged. Use no for a desktop'),
      }),
      run: recyclingRoute,
    },
  ],
};
