// Undelete Odds: how likely a deleted file is to come back, and what to do first.
// The first rule that matches wins. Odds are words, never percentages.
import { FACTS } from '../facts.js';
import { serviceLine } from '../business.js';

export const OPTIONS = {
  what_happened: ['still_in_bin', 'bin_emptied', 'saved_over', 'formatted', 'reset_or_reinstalled', 'drive_failing', 'device_broken_or_wet', 'not_sure'],
  where: ['windows_pc', 'mac', 'iphone_ipad', 'android', 'external_hard_drive', 'external_ssd', 'usb_stick', 'memory_card', 'not_sure'],
  drive_type: ['ssd', 'hard_drive', 'not_sure'],
  cloud: ['onedrive', 'google_drive', 'icloud_drive', 'icloud_photos', 'google_photos', 'dropbox', 'work_or_school', 'none', 'not_sure'],
  use_since: ['none', 'light', 'heavy', 'not_sure'],
  backup: ['yes', 'no', 'not_sure'],
};

export const SERVICES = {
  onedrive: { name: 'OneDrive', site: 'onedrive.com', bin: 'onedrive.com, then Recycle bin', versions: 'onedrive_versions', how: 'find the file, right-click it and choose Version history' },
  google_drive: { name: 'Google Drive', site: 'drive.google.com', bin: 'drive.google.com, then Bin', versions: 'google_versions', how: 'select the file and choose More, File information, then Manage versions. For a Google Doc, Sheet or Slide, open it and click Last edit at the top instead' },
  icloud_drive: { name: 'iCloud Drive', site: 'icloud.com', bin: 'icloud.com, then Drive, then Recently Deleted' },
  icloud_photos: { name: 'iCloud Photos', site: 'icloud.com/photos', bin: 'the Photos app or icloud.com/photos, then Recently Deleted' },
  google_photos: { name: 'Google Photos', site: 'photos.google.com', bin: 'photos.google.com or the Google Photos app, then Bin' },
  dropbox: { name: 'Dropbox', site: 'dropbox.com', bin: 'dropbox.com, then Deleted files', versions: 'dropbox', how: 'point at the file, click the three dots, then Activity, then Version history' },
};

const WORDS = { very_good: 'Very good', good: 'Good', fair: 'Fair', poor: 'Poor', very_poor: 'Very poor' };
const LADDER = ['good', 'fair', 'poor'];
const step = (id, title, text) => ({ id, title, text });
const isPhone = (where) => where === 'iphone_ipad' || where === 'android';
const isInternal = (where) => where === 'windows_pc' || where === 'mac';
// These share one bin between the device and the cloud, so emptying it empties both.
const sharesBin = (where, cloud) => (cloud === 'icloud_photos' && (where === 'iphone_ipad' || where === 'mac')) || (cloud === 'icloud_drive' && where === 'iphone_ipad') || (cloud === 'google_photos' && where === 'android');
const isExternal = (where) => where.startsWith('external') || where === 'usb_stick' || where === 'memory_card';
const isLoose = (where) => where === 'usb_stick' || where === 'memory_card';

const PLACE = {
  windows_pc: 'computer', mac: 'Mac', iphone_ipad: 'iPhone or iPad', android: 'phone or tablet', external_hard_drive: 'external drive',
  external_ssd: 'external SSD', usb_stick: 'USB stick', memory_card: 'memory card', not_sure: 'device',
};

const BIN = {
  windows_pc: 'Open the Recycle Bin on the desktop, right-click the file and choose Restore.',
  mac: 'Open the Bin in the Dock, right-click the file and choose Put Back.',
  iphone_ipad: 'For photos, open Photos and look for Recently Deleted. For files, open Files, then Browse, then Recently Deleted.',
  android: 'Open the app the file was in, such as Photos, Gallery or Files, and look for Bin or Trash.',
  external_hard_drive: 'Look in the Recycle Bin or Bin of the computer it was used with. It may not be there, but it takes a moment to check.',
  external_ssd: 'Look in the Recycle Bin or Bin of the computer it was used with. It may not be there, but it takes a moment to check.',
  usb_stick: 'On a Mac, plug it in and look in the Bin. On Windows, files deleted from a USB stick usually skip the Recycle Bin.',
  memory_card: 'On a Mac, plug it in and look in the Bin. On Windows, files deleted from a memory card usually skip the Recycle Bin.',
  not_sure: 'Look in the Recycle Bin or Bin on each computer, and in Recently Deleted or Bin on each phone or tablet.',
};

const HELP = () => serviceLine('It can try software-only recovery on drives that still work. An attempt is charged whether or not it works, and it does not take on failing drives.', '/data-recovery-backups/');

const binStep = (where) => step('check_bin', 'Look in the bin', BIN[where]);
const backupStep = (known, where) => step('check_backup', known ? 'Restore it from your backup' : 'Look for a backup', !known
  ? 'Think of any backup drive, old computer, or email or message you sent the file in.'
  : isPhone(where)
    ? 'If the backup is a copy of your files, copy the one you need back. If it is a full phone backup, restoring it replaces everything on the phone, so save anything newer first or get help.'
    : 'Copy the file back from the backup. This works if the backup ran after the file was made.');

// Leave the drive alone first: anything saved to it can replace the lost file.
const leaveAlone = (where, andBin) => (isInternal(where)
  ? step('stop_using', `Stop using the ${PLACE[where]}`, `New files, updates and browsing can overwrite the lost one.${andBin ? ' Looking in the bin is fine.' : ''} Use another device for everything else.`)
  : step('unplug', andBin ? `Don’t save anything else to the ${PLACE[where]}` : `Unplug the ${PLACE[where]}`, andBin ? 'Check the bin as below, then eject it, unplug it and leave it alone.' : 'Eject it, unplug it and don’t use it again until you have tried recovery.'));

function driveOdds({ what_happened: what, use_since: use }) {
  if (what === 'reset_or_reinstalled') return 'poor';
  const at = { none: 0, light: 1, not_sure: 1, heavy: 2 }[use] + (what === 'formatted' ? 1 : 0);
  return LADDER[Math.min(at, 2)];
}

function recoverySteps(where) {
  const save = 'Save anything it finds to a different drive, never the one you are recovering from.';
  const tool = `Microsoft’s own ${FACTS.windows_file_recovery.value} tool`;
  if (isInternal(where)) {
    return step('try_recovery', 'If there is no other copy, get help before installing anything', `Installing recovery software on this ${PLACE[where]} can overwrite the very file you want. Someone experienced can run it from another drive${where === 'windows_pc' ? `, for example with ${tool}, which is free` : ''}. ${save}`);
  }
  return step('try_recovery', 'Try recovery software once', `Install it on the computer, not on the ${PLACE[where]}. On a Windows PC, ${tool} is free. You type commands into it, so ask for help if that is new to you. ${save}`);
}

// Rules 8 to 13: what the storage itself allows.
function storageAnswer(input) {
  const { where, drive_type: drive, what_happened: what, cloud } = input;
  const binGone = what === 'bin_emptied' && sharesBin(where, cloud);
  const wiped = what === 'formatted' || what === 'reset_or_reinstalled';
  const sources = [];
  if (isPhone(where)) {
    return {
      rule: 8, odds: 'very_poor', sources,
      headline: wiped || binGone ? 'Very poor, so look for another copy' : 'Very poor, unless it is still in Recently Deleted or Bin, or a copy exists elsewhere',
      reason: `${wiped ? 'Once a phone or tablet has been reset, the file' : 'Once a file has gone from the bin on a phone or tablet, it'} can rarely be got back from the device itself. A copy somewhere else is the real hope.`,
      steps: [...(wiped || binGone ? [] : [binStep(where)]), step('check_cloud', 'Look in your cloud accounts', where === 'iphone_ipad' ? 'Sign in at icloud.com on another device. Check any Google Photos, OneDrive or Dropbox account too.' : 'Sign in at photos.google.com and drive.google.com on another device. Check any OneDrive or Dropbox account too.')],
      stop: ['Paying for an app that promises to find deleted files on the phone.'],
    };
  }
  if (where === 'not_sure') {
    return {
      rule: 13, odds: null, sources,
      headline: 'No odds yet, because it isn’t clear where the file was',
      reason: 'The chance depends on the type of device, so find out where the file was first.',
      steps: [
        step('stop_using', 'Stop using any device it may have been on', 'New files can overwrite a deleted one.'),
        step('check_bins', 'Check every bin', BIN.not_sure),
        step('check_cloud', 'Check each cloud account', 'Look in the bin of any OneDrive, Google Drive, Google Photos, iCloud or Dropbox account.'),
      ],
      stop: ['Installing recovery software before you know which drive to use it on.'],
    };
  }
  const bin = what === 'bin_emptied' || wiped ? [] : [binStep(where)];
  const stopUsing = leaveAlone(where, bin.length > 0);
  const stop = [`Saving, copying or installing anything onto the ${PLACE[where]}.`, ...(wiped ? ['Formatting or resetting it again.'] : [])];
  const last = [recoverySteps(where)];
  const software = where === 'mac' ? [] : ['windows_file_recovery'];

  if (isInternal(where) && drive === 'ssd') {
    return {
      rule: 9, odds: 'very_poor', stop, headline: bin.length ? 'Very poor, unless it is still in the bin or a copy exists elsewhere' : 'Very poor, so look for another copy',
      reason: 'With an internal SSD, the computer usually tells the drive it can clear deleted data, so there is often nothing left to find.',
      steps: [stopUsing, ...bin, ...last], sources: [...(where === 'windows_pc' ? ['ssd_clears'] : []), ...software],
    };
  }
  if (where === 'external_ssd') {
    return {
      rule: 10, odds: 'poor', stop, headline: 'Poor, but worth trying',
      reason: 'An external SSD may already have cleared the deleted data, but some don’t do it straight away.',
      steps: [stopUsing, ...bin, ...last], sources: software, service: HELP(),
    };
  }
  const odds = driveOdds(input);
  if (isInternal(where) && drive === 'not_sure') {
    return {
      rule: 12, odds: null, odds_by_drive: { ssd: 'very_poor', hard_drive: odds }, stop,
      headline: `It depends on the drive: very poor if it is an SSD, ${WORDS[odds].toLowerCase()} if it is a hard drive`,
      reason: 'An SSD usually clears deleted data soon afterwards. A hard drive keeps it until something new is saved over it.',
      steps: [stopUsing, ...bin, step('find_drive_type', 'Find out which drive it is', where === 'windows_pc'
        ? 'Open Task Manager, then Performance, and look under Disk. Most up-to-date Windows 10 and 11 PCs show SSD or HDD there.'
        : 'Hold Option, open the Apple menu and choose System Information, then Storage. Medium Type says Solid State or SSD, or Rotational for a hard drive.'), ...last],
      sources: [...(where === 'windows_pc' ? ['ssd_clears'] : []), ...software], service: HELP(),
    };
  }
  const why = what === 'reset_or_reinstalled'
    ? 'Reinstalling the system writes a lot of new data, which may have replaced your file.'
    : { none: 'Deleted data usually stays until something new is saved over it, and nothing has been.', light: 'Deleted data usually stays until something new is saved over it. Light use may have replaced some of it.', not_sure: 'Deleted data usually stays until something new is saved over it. How much the drive has been used since isn’t clear.', heavy: 'Heavy use since then has probably saved new data over the file.' }[input.use_since];
  return {
    rule: 11, odds, stop, headline: `${WORDS[odds]} chance of getting it back`, reason: why + (what === 'formatted' ? ' Formatting makes it harder.' : ''),
    steps: [stopUsing, ...bin, ...last], sources: software, service: HELP(),
  };
}

function versionSteps(input) {
  const { cloud, where } = input;
  const service = SERVICES[cloud];
  const steps = [];
  if (service?.versions) steps.push(step('version_history', 'Open the version history', `Go to ${service.site}, then ${service.how}. Pick the version from before the change.`));
  else if (cloud === 'icloud_photos' || cloud === 'google_photos') steps.push(step('version_history', 'Look for Revert', 'If the photo was edited rather than replaced, open it, choose Edit and look for a Revert option.'));
  if (isInternal(where)) steps.push(step('undo', 'If the file is still open, undo the changes', `Press ${where === 'mac' ? 'Command' : 'Ctrl'} and Z until the old version is back, then save it under a new name.`));
  if (where === 'mac') steps.push(step('mac_versions', 'Try the app’s own earlier versions', `Open the document and choose ${FACTS.mac_versions.value}. This works in apps that support it.`));
  if (where === 'windows_pc') steps.push(step('windows_versions', 'Look for a previous version in Windows', `Right-click the folder the file was in and choose ${FACTS.windows_versions.value}. This only works if File History or another Windows backup was already switched on.`));
  return steps;
}

function decide(input) {
  const { what_happened: what, where, cloud, backup, days_since: days } = input;
  const service = SERVICES[cloud];
  const synced = Boolean(service);

  // 1. Failing drive, or a device that is broken or wet
  if (what === 'drive_failing' || what === 'device_broken_or_wet') {
    const copies = [
      ...(backup === 'yes' ? [step('check_backup', 'Use your backup', 'Your backup is probably safe. Open it on another device and check the file is there.')] : []),
      ...(synced ? [step('check_cloud', `Look in ${service.name}`, `Your ${service.name} copy is probably safe. Sign in on another device and check.`)] : []),
      ...(cloud === 'work_or_school' ? [step('ask_it_department', 'Ask your IT department', 'A copy in your work or school account is probably safe. They can check it.')] : []),
    ];
    const another = copies.length ? copies : [step('look_for_copies', 'Look for another copy', 'Check cloud accounts and any backup drive from another device.')];
    if (what === 'device_broken_or_wet') {
      return {
        rule: 1, odds: null, headline: 'No odds yet: the files may be fine even though the device isn’t',
        reason: `${isExternal(where) ? 'Damage to the outside' : 'Damage to a screen, case or keyboard'} doesn’t always harm the files inside. The safest copy to look for is one somewhere else.`,
        steps: [
          step('make_safe', 'Leave it alone', isExternal(where) ? 'Unplug it and don’t plug it in again. If it got wet, don’t try to dry it with heat.' : 'If it got wet, turn it off and don’t charge it. If only the screen is broken and it still runs, leave it on charge and on Wi-Fi, because it may still be backing up.'),
          ...another,
          step('repair_or_lab', 'If there is no other copy, ask a repairer or a data recovery lab', 'Tell them the files matter more than the device, before they do any work. Ask for the price first.'),
        ],
        stop: ['Charging or switching on anything that got wet.', 'Resetting it, or letting a repairer reset it, before the files are safe.'],
      };
    }
    return {
      rule: 1, odds: null, headline: 'No odds: turn it off now',
      reason: isPhone(where) ? 'A device that is failing can get worse the longer it runs.' : 'A drive that is clicking or failing can get worse every second it runs. Only a specialist lab should try to read it.',
      steps: [
        step('turn_off', 'Turn it off', where === 'not_sure' || isInternal(where) || isPhone(where) ? 'Shut the device down and leave it off.' : 'Eject it if you can, unplug it and leave it unplugged.'),
        ...another,
        step('specialist_lab', 'If there is no other copy, use a data recovery lab', 'Ask for the price, and what you pay if they find nothing, before you send it.'),
      ],
      stop: ['Running recovery software, repairs or disk checks on it.', 'Turning it on again to see if it works.'],
      sources: ['failing_drive'],
    };
  }

  // 2. Saved over
  if (what === 'saved_over') {
    const canCheck = Boolean(service?.versions) || cloud === 'work_or_school';
    const inTime = days === undefined || days <= 30;
    const odds = backup === 'yes' ? 'good' : canCheck && inTime ? 'fair' : 'poor';
    const steps = [
      ...(backup === 'yes' ? [step('check_backup', 'Look in your backup', 'This works if the backup ran before it was saved over. Copy the older version somewhere else first.')] : []),
      ...(cloud === 'work_or_school' ? [step('ask_it_department', 'Ask your IT department', 'Ask if they can restore an earlier version. Their settings differ from home accounts.')] : []),
      ...versionSteps(input),
      ...(backup === 'yes' ? [] : [backupStep(false, where)]),
    ];
    return {
      rule: 2, odds, steps,
      headline: { good: 'Good, if your backup is older than the change', fair: 'Fair: an earlier version may still be there', poor: 'Poor, unless an earlier copy exists' }[odds],
      reason: 'A file that has been saved over isn’t in the bin. The way back is an earlier version or another copy.',
      stop: ['Saving the file again.', ...(backup === 'yes' ? ['Running a new backup until you have the older version, because it may replace it.'] : [])],
      notes: [
        ...(cloud === 'google_drive' ? [`Google Drive may drop earlier versions after ${FACTS.google_versions.value.days} days or ${FACTS.google_versions.value.copies} newer ones.`] : []),
        ...(cloud === 'onedrive' || cloud === 'dropbox' ? [`${service.name} keeps earlier versions for ${FACTS[service.versions].value} days on home plans.`] : []),
        ...(canCheck && !inTime ? ['It has been more than 30 days, so the earlier version may have gone. It is still worth looking.'] : []),
        ...(cloud === 'not_sure' ? ['If the file was in OneDrive, Google Drive or Dropbox, look for Version history there.'] : []),
      ],
      sources: [...(service?.versions ? [service.versions] : []), ...(where === 'mac' ? ['mac_versions'] : []), ...(where === 'windows_pc' ? ['windows_versions'] : [])],
    };
  }

  // 3. Still in the bin
  if (what === 'still_in_bin') {
    return {
      rule: 3, odds: 'very_good', headline: isLoose(where) ? 'Very good, if you can see it in the bin' : 'Very good: restore it from the bin now', reason: 'A file in the bin hasn’t gone yet. Some bins empty themselves, so do it today.',
      steps: [binStep(where)], stop: ['Emptying the bin.', 'Running a clean-up tool.'],
      notes: isLoose(where) ? [`If it isn’t in the bin, stop using the ${PLACE[where]} and ask again, because the odds change.`] : [],
    };
  }

  // 4. Formatted or reset, but synced
  if ((what === 'formatted' || what === 'reset_or_reinstalled') && synced) {
    return {
      rule: 4, odds: 'very_good', headline: `Very good, if it had finished copying to ${service.name}`,
      reason: `Wiping a device doesn’t delete the copy in ${service.name}.`,
      steps: [
        step('check_cloud_first', `Sign in to ${service.name} on another device`, `Do this before anything else. Go to ${service.site} and check the file is there.`),
        step('download_copy', 'Download a copy', 'Save it somewhere else before you set the wiped device up again.'),
        ...(backup === 'yes' ? [backupStep(true, where)] : []),
      ],
      stop: ['Deleting anything from the wiped device until you have checked, because that can delete the cloud copy too.'],
      notes: ['If it isn’t there, ask for the odds on the device itself.'],
    };
  }

  // 5. A backup
  if (backup === 'yes') {
    return {
      rule: 5, odds: 'very_good', headline: 'Very good, because you have a backup', reason: 'Restoring from a backup is safer than any recovery tool.',
      steps: [backupStep(true, where), step('check_file', 'Open the file', 'Check it is the right version before you use the device normally again.')],
      stop: ['Running a new backup until you have the file back, in case it replaces the old one.'],
    };
  }

  // 6. Work or school account: IT first, then the drive answer
  if (cloud === 'work_or_school') {
    const drive = storageAnswer(input);
    return {
      ...drive, rule: 6, service: undefined,
      headline: `Ask your IT department first. On the device itself: ${drive.headline.charAt(0).toLowerCase()}${drive.headline.slice(1)}`,
      steps: [step('ask_it_department', 'Ask your IT department today', 'Work and school accounts have their own settings, and an administrator may be able to restore the file.'), ...drive.steps],
    };
  }

  // 7. Deleted, synced and inside the service's window
  let gone = [];
  if (synced && isExternal(where)) {
    // Deleting from a stick, card or external drive doesn't usually touch the cloud copy.
    gone = [step('check_cloud_first', `Look in ${service.name} on another device`, `Deleting a file from ${where.startsWith('external') ? 'an' : 'a'} ${PLACE[where]} doesn’t usually delete a cloud copy, so it may still be in ${service.name}. Go to ${service.site}. If it isn’t there, look in its bin too.`)];
  } else if (synced) {
    const window = FACTS[cloud].value;
    const look = step('check_cloud_first', `Look in the ${service.name} bin`, `${isPhone(where) ? 'Go' : 'On another device, go'} to ${service.bin}, and restore the file.`);
    const emptied = what === 'bin_emptied' && sharesBin(where, cloud);
    if (!emptied && (days === undefined || days <= window)) {
      const odds = days === undefined ? 'good' : days === window ? 'fair' : 'very_good';
      return {
        rule: 7, odds, headline: { very_good: `Very good: it should still be in the ${service.name} bin`, good: `Good, if it was deleted less than ${window} days ago`, fair: `Fair: today may be the last day in the ${service.name} bin` }[odds],
        reason: `${service.name} ${sharesBin(where, cloud) ? '' : 'has its own bin, separate from the one on your device. It '}keeps deleted files for up to ${window} days.`,
        steps: [...(isPhone(where) || where === 'not_sure' ? [] : [leaveAlone(where, what !== 'bin_emptied')]), look, ...(what === 'bin_emptied' || sharesBin(where, cloud) ? [] : [binStep(where)]), backupStep(false, where)],
        stop: [`Emptying the ${service.name} bin.`],
        notes: [
          `If the ${service.name} bin itself was emptied, this copy has gone. Ask for the odds on the device instead.`,
          'Don’t rely on having the full time left. Check today.',
        ],
        sources: [cloud, ...(cloud === 'google_drive' ? ['google_drive_restore'] : [])],
      };
    }
gone = [step('check_cloud_first', `Look in the ${service.name} bin anyway`, emptied ? `It is the same bin on every device, so it has probably gone. It takes a moment to check. Go to ${service.bin}.` : `It keeps files for about ${window} days, so it has probably gone. Go to ${service.bin}.`)];
  }

  // 8 to 13. The storage itself
  const answer = storageAnswer(input);
  // The cloud bin and the phone's bin are the same place, so don't list both.
  const steps = answer.steps.filter((x) => !(gone.length && sharesBin(where, cloud) && x.id === 'check_bin'));
  if (gone.length) steps.splice(isPhone(where) || where === 'not_sure' ? 0 : 1, 0, ...gone);
  if (synced && isExternal(where)) answer.headline = `Very good if it is still in ${service.name}. On the ${PLACE[where]} itself: ${answer.headline.charAt(0).toLowerCase()}${answer.headline.slice(1)}`;
  return { ...answer, steps, sources: [...(answer.sources || []), ...(gone.length ? [cloud] : [])] };
}

export function estimateRecoveryOdds(input) {
  const r = decide(input);
  const { what_happened: what, where, cloud, backup, use_since: use, days_since: days } = input;
  const steps = [...r.steps];
  const has = (id) => steps.some((s) => s.id === id);
  if (r.rule >= 6 && backup !== 'yes' && !has('check_backup')) steps.splice(Math.max(1, steps.length - (has('try_recovery') ? 1 : 0)), 0, backupStep(false, where));
  if (r.rule >= 9 && cloud === 'not_sure' && !has('check_cloud')) steps.splice(Math.max(0, steps.findIndex((x) => x.id === 'check_bin')) + 1, 0, step('check_cloud', 'Check your cloud accounts from another device', 'Look in the bin of any OneDrive, Google Drive, Google Photos, iCloud or Dropbox account. These bins are separate from the one on your device.'));
  const ask = [];
  if (r.rule === 2 && cloud === 'not_sure') ask.push('Was the file in OneDrive, Google Drive or Dropbox?');
  if (r.rule >= 6) {
    if (what === 'not_sure') ask.push('What happened to the file: was the bin emptied, was the drive formatted, or was it saved over?');
    if (where === 'not_sure') ask.push('Which device or drive was it on?');
    if (cloud === 'not_sure') ask.push('Was the folder copied to a cloud service such as OneDrive, iCloud or Google Drive?');
    if (backup === 'not_sure') ask.push('Is there a backup anywhere?');
    if (r.rule >= 11 && use === 'not_sure' && !isPhone(where)) ask.push('Has it been used much since?');
    if (r.rule === 7 && days === undefined) ask.push('How many days ago was it deleted?');
  }
  return { ...r, steps, ask, notes: [...(r.notes || []), ...(r.odds || r.odds_by_drive ? ['This is a guide from general rules. Nobody can be certain until they look.'] : [])] };
}

export function checkWindow({ service: id, days_since_deletion: days }) {
  if (id === 'work_or_school') {
    return {
      status: 'ask_it_department', headline: 'Ask your IT department today', reason: 'Work and school accounts keep deleted files for as long as the organisation chooses.',
      steps: [step('ask_it_department', 'Contact IT', 'Give them the file name, where it was and roughly when it was deleted.')],
    };
  }
  if (id === 'not_sure') {
    return {
      status: 'not_known', headline: 'Check every service you use today', reason: 'Home accounts on the main services keep deleted files for about 30 days.',
      steps: Object.entries(SERVICES).map(([key, s]) => step(`check_${key}`, s.name, `Go to ${s.bin}.`)), sources: Object.keys(SERVICES),
    };
  }
  const s = SERVICES[id];
  const window = FACTS[id].value;
  const left = window - days;
  const status = left > 0 ? 'should_be_there' : left === 0 ? 'check_today' : 'not_expected';
  return {
    status, days_left: Math.max(0, left),
    headline: {
      should_be_there: `It should still be in ${s.name}, with about ${left} ${left === 1 ? 'day' : 'days'} left`,
      check_today: `Check ${s.name} today: this may be the last day`,
      not_expected: `It has probably gone from ${s.name}, but look anyway`,
    }[status],
    reason: `${s.name} keeps deleted files for up to ${window} days on home accounts.`,
    steps: [
      step('open_bin', 'Open the bin', `Go to ${s.bin}. Find the file and restore it.`),
      ...(status === 'not_expected' ? [step('other_copies', 'Look for another copy', 'Check backups, other devices, and emails or messages you sent it in.')] : []),
    ],
    notes: [
      'If the bin has been emptied by hand, the file has gone from there already.',
      'Don’t rely on having the full time left. Check today.',
      ...(id === 'dropbox' ? ['Paid business plans keep files for longer.'] : []),
    ],
    sources: [id, ...(id === 'google_drive' ? ['google_drive_restore'] : [])],
  };
}
