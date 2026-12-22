import * as z from 'zod';
import { choice, choices, optionalChoice, pastDate } from '../validate.js';
import { OPTIONS, REFUND_OPTIONS, buildPlan, checkRefund } from '../rules/scam-first-hour-uk.js';

export default {
  slug: 'scam-first-hour-uk',
  title: 'Scam First Hour UK',
  description: 'Let a scammer onto your computer? A UK plan in order: bank, 159, passwords, reporting, clean-up.',
  version: '1.0.0',
  instructions: 'For someone in the UK who has just been scammed, or the person helping them. If they are still talking to the scammer, tell them to hang up, take any device the scammer is connected to offline, then ring their bank on 159 from a different phone, before you ask anything else. If anyone is in danger, tell them to ring 999 first. Then call build_scam_action_plan with what you know, using not_sure rather than guessing. Give the steps in order, starting with the first one, in short plain sentences. Be kind: it is not their fault. Never promise a refund. Never ask for or send passwords, card numbers, codes or names.',
  tools: [
    {
      name: 'build_scam_action_plan',
      title: 'Build scam action plan',
      description: 'An ordered UK plan for the first hour after a scam: what to do now, today and this week. Covers remote access, bank transfers, shared details, gift cards, couriers and suspicious links, with the right numbers for each UK nation.',
      schema: z.strictObject({
        what_happened: choices(OPTIONS.what_happened, 'Everything that happened, one or more. shared_bank_login covers a bank password, PIN or a one-time code from the bank. remote_access covers screen sharing'),
        still_happening: choice(OPTIONS.still_happening, 'Whether they are still on the phone to the scammer, or the scammer is still connected to a device'),
        device: optionalChoice(OPTIONS.device, 'Device the scammer got into or the link was opened on. Use none if no device was involved'),
        device_owner: optionalChoice(OPTIONS.device_owner, 'Whose device it is, from the point of view of the person who was scammed. Use mine if it is theirs'),
        other_safe_device: optionalChoice(OPTIONS.other_safe_device, 'Whether they have another phone, tablet or computer the scammer has not touched'),
        nation: optionalChoice(OPTIONS.nation, 'Which part of the UK they are in'),
        helping_someone: optionalChoice(OPTIONS.helping_someone, 'Yes if the person asking is helping someone else', 'no'),
      }),
      tidy: {
        lists: ['what_happened'],
        aliases: {
          what_happened: { one_time_code: 'shared_bank_login', otp: 'shared_bank_login', shared_one_time_code: 'shared_bank_login', card_security_code: 'shared_card_details', cvv: 'shared_card_details', pin: 'shared_bank_login', shared_pin: 'shared_bank_login', screen_sharing: 'remote_access', sent_money: 'paid_someone', gift_cards: 'read_out_gift_card_codes', clicked_link: 'opened_link_only', opened_link: 'opened_link_only', not_sure: 'something_else_or_not_sure', other: 'something_else_or_not_sure' },
          still_happening: { yes: 'not_sure', no: 'neither', on_call: 'on_the_call', on_the_phone: 'on_the_call', connected: 'still_connected' },
          device: { laptop: 'computer', pc: 'computer', mac: 'computer', windows_pc: 'computer', phone: 'phone_or_tablet', iphone: 'phone_or_tablet', ipad: 'phone_or_tablet', tablet: 'phone_or_tablet', android: 'phone_or_tablet', mobile: 'phone_or_tablet', landline: 'none' },
          device_owner: { work: 'work_or_school', school: 'work_or_school', relative: 'someone_elses', someone_else: 'someone_elses' },
          nation: { uk: 'not_sure', united_kingdom: 'not_sure', gb: 'not_sure', ni: 'northern_ireland' },
        },
      },
      run: buildPlan,
    },
    {
      name: 'check_refund_deadline',
      title: 'Check refund deadline',
      description: 'Which UK refund rules apply to money lost in a scam, whether the time limit is open, on its last day or passed, and what to do either way.',
      schema: z.strictObject({
        who_paid: choice(REFUND_OPTIONS.who_paid, 'Who made the payment. i_did includes being tricked into it. someone_else means the scammer took it'),
        how_paid: choice(REFUND_OPTIONS.how_paid, 'How it was paid. payment_app covers PayPal and similar. Use not_sure for anything not listed'),
        went_to: optionalChoice(REFUND_OPTIONS.went_to, 'Where the money went first. my_own_account means an account in their own name'),
        first_payment: pastDate('Date of the first payment, as YYYY-MM-DD. Leave out if there was only one or it is not known').optional(),
        last_payment: pastDate('Date of the last or only payment, as YYYY-MM-DD. Leave out if not known').optional(),
      }),
      tidy: { aliases: {
        who_paid: { me: 'i_did', i_paid: 'i_did', scammer: 'someone_else' },
        how_paid: { bank_transfer: 'uk_bank_transfer', faster_payment: 'uk_bank_transfer', faster_payments: 'uk_bank_transfer', chaps: 'uk_bank_transfer', paypal: 'payment_app', gift_cards: 'gift_card', international_transfer: 'overseas_transfer' },
        went_to: { scammer: 'someone_else', own_account: 'my_own_account', crypto: 'crypto_wallet' },
      } },
      run: (args) => checkRefund(args),
    },
  ],
};
