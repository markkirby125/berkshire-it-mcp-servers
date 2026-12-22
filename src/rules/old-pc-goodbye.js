// Old PC Goodbye: a safe order for getting rid of a computer. The stops come first,
// so nobody is told to wipe a computer that isn't theirs or holds the only copy of files.
import { FACTS } from '../facts.js';
import { serviceLine } from '../business.js';
import { longDate } from '../validate.js';

export const OPTIONS = {
  owner: ['mine', 'relative_or_friend', 'work_or_school', 'someone_who_died', 'inherited_estate_settled', 'not_sure'],
  state: ['works', 'dead_screen', 'wont_start', 'wont_turn_on', 'not_sure'],
  system: ['windows_11', 'windows_10', 'windows_8', 'windows_7_or_older', 'windows_not_sure', 'macos_12_or_later', 'macos_10_15_or_11', 'macos_10_14_or_older', 'macos_not_sure', 'chromebook', 'other_or_not_sure'],
  mac_type: ['apple_silicon', 'intel_t2', 'intel_older', 'not_sure'],
  plan: ['sell', 'donate', 'give_away', 'recycle', 'not_sure'],
  backed_up: ['yes', 'no', 'not_sure'],
  swollen_battery: ['yes', 'no', 'not_sure'],
};
export const ACCOUNTS = ['microsoft_account', 'apple_account', 'adobe', 'itunes', 'other_paid_software', 'none', 'not_sure'];

const step = (id, title, text) => ({ id, title, text });
const COUNCIL = 'Ring your council recycling centre before you move it, and ask how to bring it in.';

const batterySafety = () => step('battery_safety', 'Stop using it', 'If it is plugged in, switch it off at the wall. Don’t use it, charge it, press it or try to take the battery out. Keep it away from anything that burns. If it smokes, hisses or catches fire: get out, stay out and ring 999.');
const batteryCheck = () => step('check_battery', 'Check the battery isn’t swollen', 'Look for a bulging case, a raised trackpad or a lid that no longer shuts flat. If you see any of these, stop there and say so, because the plan changes.');

function stopFor({ owner, state, backed_up: backedUp, swollen_battery: swollen }) {
  const notBackedUp = backedUp !== 'yes';
  if (swollen === 'yes') {
    const settle = [
      owner === 'work_or_school' && 'It belongs to work or a school, so tell their IT department about the battery and let them decide what happens to it.',
      owner === 'someone_who_died' && 'It belonged to someone who has died, so speak to the executor before it is destroyed.',
      owner === 'not_sure' && 'Find out whose it is before it is destroyed.',
      notBackedUp && 'It may hold the only copy of some files. Ask a data recovery specialist whether the drive can be taken out safely first.',
    ].filter(Boolean);
    return {
      stop_reason: 'swollen_battery', headline: 'Stop: a swollen battery is a fire risk',
      reason: 'Deal with the battery first. Wiping would mean charging and running the computer, which isn’t safe.',
      steps: [batterySafety(), ...(settle.length ? [step('settle_first', 'Don’t hand it over for destruction yet', settle.join(' '))] : []), ...(owner === 'work_or_school' ? [] : [step('ring_council', 'Ring the council recycling centre', COUNCIL)])],
      stop: ['Charging it or switching it on, even to copy files or wipe it.', 'Putting it in a household bin.'],
      notes: settle.length ? [] : ['The drive still holds your data. Ask how it will be destroyed.'],
      sources: ['swollen_battery', 'ico_delete'],
    };
  }
  if (owner === 'work_or_school') {
    return {
      stop_reason: 'work_or_school', headline: 'Stop: give it back to the IT department',
      reason: 'It isn’t yours to sell, wipe or recycle, even if it is old or you have left.',
      steps: [step('return_to_it', 'Contact the IT department', 'Ask how they want it returned. Tell them if any personal files are on it, and let them say whether you can copy those off.')],
      stop: ['Wiping it or removing anything from it.'],
    };
  }
  if (owner === 'someone_who_died') {
    return {
      stop_reason: 'someone_who_died', headline: 'Stop: keep it until the estate is settled',
      reason: 'It may hold photos, wills, bank details or accounts that the family and executor need.',
      steps: [
        step('speak_to_executor', 'Speak to the executor', 'They decide what happens to it. Agree who may look at the files.'),
        step('copy_everything', 'Copy everything to a separate drive', 'With the executor’s agreement, copy the whole user folder, not only the photos. If it won’t start, don’t throw it away, because a specialist may still read the drive.'),
        step('keep_it', 'Keep the computer safe', 'Store it until the estate is settled and the executor agrees it can go. Then come back for the wipe steps.'),
      ],
      stop: ['Wiping it, resetting it or closing its accounts.'],
    };
  }
  if (owner === 'not_sure') {
    return {
      stop_reason: 'owner_not_known', headline: 'Stop: find out whose it is first',
      reason: 'If it belongs to someone else, wiping it could destroy their files.',
      steps: [step('find_owner', 'Find out whose it is', 'Look for a work or school sticker, and ask the people it may belong to. Then ask again.')],
      stop: ['Wiping it or giving it away.'],
    };
  }
  if (state !== 'works' && state !== 'dead_screen' && notBackedUp) {
    return {
      stop_reason: 'files_at_risk', headline: 'Stop: it may hold the only copy of your files',
      reason: state === 'not_sure' ? 'Find out whether it starts, and whether your files are safe, before you do anything else.' : 'A computer that won’t start often still has a readable drive inside.',
      steps: [
        step('do_not_dispose_yet', 'Don’t wipe it or get rid of it yet', 'Once it has gone, so have the files.'),
        ...(state === 'not_sure' ? [step('try_starting', 'See if it starts', 'Plug it in, leave it for half an hour, then press the power button.')] : []),
        step('check_other_copies', 'Look for other copies', 'Check any backup drive, OneDrive, iCloud, Google Drive and your phone.'),
        step('ask_specialist', 'If anything is missing, ask a data recovery specialist', 'They may be able to read the drive. Ask for the price before you agree.'),
      ],
      stop: ['Resetting or reinstalling it to make it start.'],
    };
  }
  return null;
}

const isMac = (system) => system.startsWith('macos');
const isWindows = (system) => system.startsWith('windows');

// The wipe itself. The first row that matches wins.
function wipeFor({ state, system, mac_type: mac }) {
  const starts = state === 'works' || state === 'dead_screen';
  if (state === 'wont_turn_on') {
    return { row: 1, destroy: true, text: 'It won’t turn on, but the files on the drive may still be readable. Use a recycler and ask how they destroy data, or have the drive taken out and destroyed.', sources: ['ico_delete'] };
  }
  if (['windows_7_or_older', 'windows_not_sure', 'other_or_not_sure'].includes(system)) {
    const known = system === 'windows_7_or_older';
    return { row: 2, destroy: true, text: `${known ? 'Windows 7 and older have no built-in reset you can rely on.' : 'If you can’t find out which system it is, don’t rely on a built-in reset.'} Use a recycler that destroys the drive, and ask how they do it. Or get help to wipe it properly.`, sources: ['ico_delete', ...(known ? ['old_windows'] : [])] };
  }
  if (system === 'chromebook' && !starts) {
    return { row: 9, destroy: true, text: 'A Chromebook has to start before it can be reset. Use a recycler and ask how they destroy data, or have the drive destroyed.', sources: ['ico_delete'] };
  }
  if (system === 'chromebook') {
    return { row: 9, text: 'Sign out, then hold Ctrl, Alt, Shift and R together. Choose Restart, then Powerwash, then Continue. Stop at the welcome screen and don’t sign in again.', sources: ['chromebook_reset'] };
  }
  if (isWindows(system) && !starts) {
    return { row: 3, text: 'Start the PC from its recovery menu. It often opens by itself after a few failed starts. Choose Troubleshoot, then Reset this PC, then Remove everything. If it offers to clean the drive fully, say yes. It may ask for the BitLocker key.', sources: ['windows_reset'] };
  }
  if (system === 'windows_11') return { row: 4, text: 'Open Settings, System, Recovery, then Reset PC. Choose Remove everything, then change the settings so Clean data is on.', sources: ['windows_reset'] };
  if (system === 'windows_10') return { row: 5, text: 'Open Settings, Update & Security, Recovery, then under Reset this PC press Get started. Choose Remove everything, then change the settings so Clean data is on.', sources: ['windows_reset'] };
  if (system === 'windows_8') return { row: 6, text: 'Open PC settings, Update and recovery, Recovery, then “Remove everything and reinstall Windows”. If it offers to clean the drive fully, choose that.', sources: ['old_windows'] };
  if (system === 'macos_12_or_later' && (mac === 'apple_silicon' || mac === 'intel_t2') && starts) {
    return { row: 7, eraseAll: true, text: 'Open System Settings, General, Transfer or Reset, then Erase All Content and Settings. On macOS 12, open System Preferences and find it in the menu at the top of the screen.', sources: ['mac_erase'] };
  }
  const silicon = 'Hold the power button until Options appears, then choose Options and Continue.';
  const intel = 'Turn it on and straight away hold Command and R.';
  const start = mac === 'apple_silicon' ? silicon : mac === 'intel_t2' || mac === 'intel_older' ? intel : `On a Mac with an Apple chip: ${silicon.charAt(0).toLowerCase()}${silicon.slice(1)} On an Intel Mac: ${intel.charAt(0).toLowerCase()}${intel.slice(1)}`;
  return { row: 8, macOlder: true, text: `Shut the Mac down, then start it from macOS Recovery. ${start} Use Disk Utility to erase the drive, then reinstall macOS. Stop at the welcome screen.`, sources: ['mac_older', 'mac_recovery'] };
}

export function buildChecklist(input) {
  const { owner, state, system, mac_type: mac, plan, backed_up: backedUp, swollen_battery: swollen, accounts } = input;
  const stopped = stopFor(input);
  if (stopped) return swollen === 'not_sure' ? { ...stopped, steps: [batteryCheck(), ...stopped.steps] } : stopped;

  const wipe = wipeFor(input);
  const starts = state === 'works' || state === 'dead_screen';
  const windows = isWindows(system);
  const passOn = plan === 'sell' || plan === 'donate' || plan === 'give_away';
  const uses = (name) => accounts.includes(name) || accounts.includes('not_sure');
  const maybe = (name, text) => (accounts.includes(name) ? text : `If you use one: ${text.charAt(0).toLowerCase()}${text.slice(1)}`);
  const mac12Maybe = system === 'macos_not_sure' && mac !== 'intel_older';
  const steps = [];
  const sources = [];

  if (swollen === 'not_sure') { steps.push(batteryCheck()); sources.push('swollen_battery'); }
  if (state === 'not_sure') steps.push(step('try_starting', 'See if it starts', 'Plug it in, leave it for half an hour, then press the power button. If it starts normally, say so, because there is an easier way to wipe it. If nothing happens at all, say that too.'));
  if (starts && (system === 'windows_not_sure' || system === 'other_or_not_sure' || mac12Maybe)) {
    steps.push(step('find_version', 'Find out which system it runs', system === 'other_or_not_sure' ? 'Look for a Windows, Apple or Chrome logo when it starts. Then ask again, because most have a built-in way to wipe them.'
      : mac12Maybe ? 'Open the Apple menu, then About This Mac. If it says macOS 12 or later, ask again, because there may be a quicker way to erase it.'
        : 'Press the Windows key and R, type winver and press Enter. Then ask again, because Windows 8 and later have a built-in reset.'));
  }
  if (owner === 'inherited_estate_settled') steps.push(step('get_agreement', 'Check the family has everything', 'Ask the executor and close family before you wipe it, because this can’t be undone.'));
  if (owner === 'inherited_estate_settled' && isMac(system)) { steps.push(step('check_apple_lock', 'Check you can sign out of their Apple Account', 'Erasing or signing out may ask for their Apple password. If you don’t know it, ask Apple about removing the lock before you sell or give away the Mac. Apple will want to see a death certificate.')); sources.push('apple_after_death'); }
  if (owner === 'relative_or_friend') steps.push(step('get_agreement', 'Check the owner agrees', 'Make sure they are happy for it to be wiped and have everything they need from it.'));
  if (state === 'dead_screen') steps.push(step('connect_monitor', 'Plug it into a TV or monitor', 'Use an HDMI or similar cable. The picture may appear by itself. If not, on Windows press the Windows key and P, then the down arrow and Enter.'));
  steps.push(backedUp === 'yes'
    ? step('back_up', 'Check your backup', 'Open a few photos and documents from the backup on another device, so you know it works.')
    : step('back_up', 'Back up your files', 'Copy your photos, documents, bookmarks and saved emails to a separate drive or cloud account. Then open a few from the backup to check it works.'));
  if (system === 'chromebook') sources.push('chromebook_reset');
  steps.push(step('list_accounts', 'Write down which accounts you use on it', 'Make sure you can sign in to each one on another device before this computer goes.'));
  steps.push(step('check_codes', 'Check sign-in codes reach another device', 'If this computer approves sign-ins or shows codes, move that to your phone first.'));
  sources.push('before_selling');

  if (!wipe.destroy) {
    if (windows && system !== 'windows_8') {
      steps.push(step('find_bitlocker_key', 'Find the BitLocker key', 'The reset may ask for it. On another device, sign in at account.microsoft.com/devices/recoverykey.'));
    }
    if (starts && system !== 'chromebook' && uses('adobe')) { steps.push(step('deactivate_adobe', 'Sign out of Adobe apps', maybe('adobe', 'Open any Adobe app, then Help, then Sign Out. This signs you out of all Adobe apps on this computer.'))); sources.push('adobe'); }
    if (starts && system !== 'chromebook' && uses('other_paid_software')) steps.push(step('free_licences', 'Free up other paid software', maybe('other_paid_software', 'Sign out of or deactivate it, and keep the licence keys.')));
    if (starts && windows && (accounts.includes('itunes') || accounts.includes('apple_account'))) { steps.push(step('sign_out_apple', 'Sign out of iTunes and iCloud', 'In iTunes, choose Account, Authorisations, Deauthorise This Computer. If you have iCloud for Windows, open it and sign out.')); sources.push('mac_older'); }
    if (windows) steps.push(step('check_second_drive', 'Check for a second drive', 'Some PCs have two drives. If the reset asks, choose to remove files from all drives, not only the Windows one.'));
    if (wipe.macOlder && starts) {
      steps.push(step('sign_out_mac', 'Sign out of Apple services', `Sign out of iCloud, then open Messages and sign out there too.${system === 'macos_10_14_or_older' || system === 'macos_not_sure' ? ' On macOS Mojave or older, open iTunes and choose Account, Authorisations, Deauthorise This Computer.' : ''}`));
    }
    steps.push(step('unplug_backup_drive', 'Unplug the backup drive', 'Unplug every external drive and USB stick, so the wipe can’t touch them. Plug a laptop into the mains.'));
    steps.push(step('wipe', wipe.macOlder || wipe.eraseAll ? 'Erase the Mac' : system === 'chromebook' ? 'Reset the Chromebook' : 'Wipe the PC', wipe.text));
    if (wipe.macOlder && !starts) { sources.push('mac_remove'); steps.push(step('remove_from_apple_account', 'Remove it from your Apple Account', 'If you couldn’t sign out on the Mac itself, leave it switched off after the erase. On another device, sign in at icloud.com/find, choose the Mac, then Remove This Device. The next owner is locked out until you do.')); }
    if (windows && uses('microsoft_account')) { steps.push(step('unlink_microsoft_account', 'Remove it from your Microsoft account', maybe('microsoft_account', 'On another device, sign in at account.microsoft.com/devices, choose this PC and remove it.'))); sources.push('unlink_pc'); }
  } else {
    if (starts && uses('adobe')) { steps.push(step('deactivate_adobe', 'Sign out of Adobe apps', maybe('adobe', 'Open any Adobe app, then Help, then Sign Out. This signs you out of all Adobe apps on this computer.'))); sources.push('adobe'); }
    steps.push(step('destroy_drive', 'Have the drive destroyed', wipe.text));
  }
  sources.push(...wipe.sources);

  const keepBack = wipe.destroy || wipe.row === 6 || (wipe.row === 3 && system === 'windows_8');
  if (keepBack || plan === 'recycle') steps.push(step('recycle', passOn ? 'Recycle it instead of passing it on' : 'Recycle it', 'Ask for your free recycling routes. The seller of a new computer or your council can usually take it.'));
  else if (passOn) steps.push(step('hand_over', { sell: 'Sell it', donate: 'Donate it', give_away: 'Give it away' }[plan], 'Leave it at the welcome screen and include the charger. Don’t give anyone your password.'));
  else steps.push(step('choose_route', 'Then sell, donate or recycle it', 'If you want to recycle it, ask for the free routes near you.'));

  const notes = [];
  if (windows && !wipe.destroy) {
    notes.push('Never choose “Keep my files” on a computer that is leaving the house.');
    notes.push('Microsoft says this reset doesn’t meet government and industry data erasure standards. If the files were very sensitive, have the drive destroyed instead.');
  }
  if (system === 'windows_10' && !wipe.destroy && plan !== 'recycle') { notes.push(`Security updates for enrolled home PCs on Windows 10 end on ${longDate(FACTS.windows_10_updates.value)}. The new owner should enrol with their own account.`); sources.push('windows_10_updates'); }
  if (system === 'windows_8' || system === 'windows_7_or_older') { notes.push('This version of Windows gets no security updates, so it isn’t a safe computer to pass on.'); sources.push('old_windows'); }
  if (!starts && !wipe.destroy) notes.push('If the reset or erase won’t finish, the drive may be faulty. Don’t pass the computer on. Have the drive destroyed.');
  if (wipe.eraseAll) notes.push('Erase All Content and Settings also signs you out of Apple services, so you don’t need to do that first.');

  const ask = [];
  if (system === 'macos_12_or_later' && mac === 'not_sure' && starts) ask.push('Which kind of Mac is it? In About This Mac, a chip named Apple M1 or later means Apple silicon. Apple silicon and T2 Macs have a quicker way to erase.');

  return {
    row: wipe.row,
    headline: steps.some((x) => x.id === 'find_version') && wipe.destroy ? 'Find out which system it runs first, then back it up' : wipe.destroy ? 'Your checklist: save your files, then have the drive destroyed' : 'Your checklist: back up, sign out, wipe, then let it go',
    steps, notes, ask, sources,
    service: starts && !wipe.destroy ? serviceLine('It can help you back up, move your files and wipe the old computer.', '/data-recovery-backups/') : undefined,
  };
}

export function recyclingRoute({ buying_replacement: buying, longest_side_cm: size, swollen_battery: swollen }) {
  if (swollen === 'yes') {
    return {
      headline: 'Ring your council recycling centre before you move it', reason: 'A swollen battery is a fire risk, so don’t take it to a shop or put it in a bin.',
      steps: [batterySafety(), step('council', 'Ring the council recycling centre', COUNCIL)], stop: ['Posting it.', 'Putting it in a household bin.'], sources: ['swollen_battery'],
    };
  }
  const steps = [];
  const sources = [];
  if (swollen === 'not_sure') { steps.push(batteryCheck()); sources.push('swollen_battery'); }
  if (buying !== 'no') {
    steps.push(step('retailer', buying === 'yes' ? 'Ask the seller of your new computer' : 'If you are buying a new computer, ask the seller', 'In a shop or online, the seller must offer or pay towards a free way to recycle the old one. It may not be at their own counter, so ask before you go. Collection from home can cost money.'));
    sources.push('takeback');
  }
  if (size !== undefined && size < FACTS.small_items_cm.value) {
    steps.push(step('large_shop', 'Take it to a large electrical shop', `Most large electrical shops must take items under ${FACTS.small_items_cm.value} cm on the longest side for free, even if you buy nothing. Some are exempt, so check first.`));
    sources.push('small_items_cm');
  }
  steps.push(step('council', 'Use a council recycling centre', 'Most take computers. Check your council’s website first, because some need a booking.'));
  steps.push(step('postcode_finder', 'Search by postcode', 'The Recycle Your Electricals website lists places near you.'));
  sources.push('recycle_finder', 'ico_delete');
  return {
    headline: `You have ${steps.filter((s) => ['retailer', 'large_shop', 'council'].includes(s.id)).length > 1 ? 'more than one free route' : 'a free route'} to try`,
    reason: 'Back up and wipe it before it goes. Ask for the wipe checklist if you haven’t done that yet.',
    steps, sources,
    notes: ['Recycling centres don’t usually wipe computers for you, so ask how the data is destroyed.'],
    ask: size === undefined ? [`How long is its longest side? Under ${FACTS.small_items_cm.value} cm opens up another route.`] : [],
  };
}
