import * as z from 'zod';
import { choice, optionalChoice, wholeNumber } from '../validate.js';
import { OPTIONS, SERVICES, estimateRecoveryOdds, checkWindow } from '../rules/undelete-odds.js';

export default {
  slug: 'undelete-odds',
  title: 'Undelete Odds',
  description: 'Can I get my deleted file back? Recovery odds, what to stop doing and where to look first.',
  version: '1.0.0',
  instructions: 'For someone at home who has lost a file or photo. If the drive is clicking or grinding, or the device got wet, tell them to turn it off and not charge it before you ask anything. Otherwise ask what happened and where the file was before calling estimate_recovery_odds, and use not_sure rather than guessing. Give the first step before anything else, because continued use of a drive can destroy the file. Never turn the words into percentages. Send only the choices listed: no file names or personal details.',
  tools: [
    {
      name: 'estimate_recovery_odds',
      title: 'Estimate recovery odds',
      description: 'How likely a deleted, overwritten or formatted file or photo is to come back, in words, with the reason, what to stop doing and where to look, in order. Covers Windows PCs, Macs, phones, external drives, USB sticks and memory cards.',
      schema: z.strictObject({
        what_happened: choice(OPTIONS.what_happened, 'What happened to the file. bin_emptied also covers "deleted for good". drive_failing means clicking, grinding or not being recognised. device_broken_or_wet means a smashed, soaked or dead device'),
        where: choice(OPTIONS.where, 'Where the file was stored'),
        drive_type: optionalChoice(OPTIONS.drive_type, 'Type of drive inside the Windows PC or Mac. Ignored for anything else'),
        days_since: wholeNumber(0, 3650, 'Whole days since it was deleted. Leave out if not known').optional(),
        cloud: optionalChoice(OPTIONS.cloud, 'Cloud service that held a copy of the file'),
        use_since: optionalChoice(OPTIONS.use_since, 'How much the device or drive has been used since'),
        backup: optionalChoice(OPTIONS.backup, 'Whether a backup of the file exists'),
      }),
      tidy: {
        aliases: {
          what_happened: { deleted: 'not_sure', permanently_deleted: 'bin_emptied', deleted_for_good: 'bin_emptied', overwritten: 'saved_over', reset: 'reset_or_reinstalled', factory_reset: 'reset_or_reinstalled', broken: 'device_broken_or_wet', wet: 'device_broken_or_wet' },
          where: { iphone: 'iphone_ipad', ipad: 'iphone_ipad', pc: 'windows_pc', windows: 'windows_pc', windows_laptop: 'windows_pc', macbook: 'mac', imac: 'mac', sd_card: 'memory_card', usb: 'usb_stick', usb_drive: 'usb_stick', memory_stick: 'usb_stick', android_phone: 'android' },
          cloud: { icloud: 'icloud_drive', work: 'work_or_school', school: 'work_or_school' },
        },
      },
      run: estimateRecoveryOdds,
    },
    {
      name: 'check_deleted_file_window',
      title: 'Check deleted file window',
      description: 'Whether a deleted file should still be in the bin of OneDrive, Google Drive, iCloud Drive, iCloud Photos, Google Photos or Dropbox, how many days are left and where to click.',
      schema: z.strictObject({
        service: choice([...Object.keys(SERVICES), 'work_or_school', 'not_sure'], 'Cloud service. Use work_or_school for an account run by an employer, school or college'),
        days_since_deletion: wholeNumber(0, 3650, 'Whole days since it was deleted'),
      }),
      run: checkWindow,
    },
  ],
};
