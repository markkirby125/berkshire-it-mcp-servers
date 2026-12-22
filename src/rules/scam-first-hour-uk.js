// Scam First Hour UK: what to do after a scam, in order, and which refund rules apply.
// The plan shows every step that applies. The refund rules stop at the first match.
import { FACTS } from '../facts.js';
import { PHONE, serviceLine } from '../business.js';
import { InputError, addMonths, longDate, ukToday } from '../validate.js';

export const OPTIONS = {
  what_happened: ['remote_access', 'installed_something', 'paid_someone', 'moved_money_to_own_account', 'shared_card_details', 'shared_bank_login', 'shared_password', 'sent_identity_documents', 'read_out_gift_card_codes', 'courier_coming', 'courier_been', 'opened_link_only', 'something_else_or_not_sure'],
  still_happening: ['on_the_call', 'still_connected', 'both', 'neither', 'not_sure'],
  device: ['computer', 'phone_or_tablet', 'both', 'none', 'not_sure'],
  device_owner: ['mine', 'someone_elses', 'work_or_school', 'not_sure'],
  other_safe_device: ['yes', 'no', 'not_sure'],
  nation: ['england', 'wales', 'scotland', 'northern_ireland', 'not_sure'],
  helping_someone: ['yes', 'no'],
};

export const REFUND_OPTIONS = {
  who_paid: ['i_did', 'someone_else', 'not_sure'],
  how_paid: ['uk_bank_transfer', 'credit_card', 'debit_card', 'cash', 'gift_card', 'overseas_transfer', 'payment_app', 'not_sure'],
  went_to: ['someone_else', 'my_own_account', 'crypto_wallet', 'not_sure'],
};

const step = (when, id, title, text) => ({ when, id, title, text });
const V = FACTS.victim_support.value;

function reporting(nation) {
  const england = `Report it to Report Fraud on ${FACTS.report_fraud.value} or at reportfraud.police.uk.`;
  const scotland = `Ring Police Scotland on ${FACTS.report_scotland.value}.`;
  const ni = `Report it to Report Fraud on ${FACTS.report_fraud.value}, or ring the police on ${FACTS.report_ni.value}.`;
  return {
    england: [england, ['report_fraud']], wales: [england, ['report_fraud']], scotland: [scotland, ['report_scotland']], northern_ireland: [ni, ['report_ni']],
    not_sure: [`England and Wales: ${england} Scotland: ${scotland} Northern Ireland: ${ni}`, ['report_fraud', 'report_scotland', 'report_ni']],
  }[nation];
}

function support(nation) {
  const england = `Victim Support on ${V.england_wales}`;
  const scotland = `Victim Support Scotland on ${V.scotland}`;
  const ni = `Victim Support NI on ${V.belfast} (Belfast) or ${V.foyle} (Foyle)`;
  return { england, wales: england, scotland, northern_ireland: ni, not_sure: `${england} (England and Wales), ${scotland}, or ${ni}` }[nation];
}

function cleaning({ device, owner, broken, suspect }) {
  if (owner === 'work_or_school') return 'Don’t clean it yourself. Take it offline and leave it to the IT team.';
  const ask = { someone_elses: 'Ask the owner first. ', not_sure: 'If it belongs to work or a school, leave it to their IT team. ' }[owner] ?? '';
  if (!broken) {
    const scan = { computer: ' Then run an antivirus scan.', phone_or_tablet: '' }[device] ?? ' If it is a computer, run an antivirus scan too.';
    return `${ask}${suspect ? 'Remove anything you don’t recognise. Then go back online and install any updates.' : 'Install any updates and remove anything you don’t recognise.'}${scan} If you find signs that someone got in, ask again, because it needs a deeper clean.`;
  }
  const phone = 'Save your photos, contacts and evidence. Check you know your Apple or Google password and can still get sign-in codes. Then do a factory reset.';
  const computer = 'Note the name of the program the scammer used, then remove it. Go back online for updates and run a full antivirus scan. If that can’t clean it, copy your files off and then wipe it.';
  return ask + ({ computer, phone_or_tablet: phone }[device] ?? `Computer: ${computer} Phone or tablet: ${phone}`);
}

export function buildPlan(input) {
  const { device_owner: owner, nation, still_happening: still } = input;
  const what = new Set(input.what_happened);
  const link = what.delete('opened_link_only');
  const did = (id) => what.has(id);
  const unsure = did('something_else_or_not_sure');
  const connected = still === 'still_connected' || still === 'both';
  const helping = input.helping_someone === 'yes';
  const work = owner === 'work_or_school';
  const courier = did('courier_coming');

  // "No device" can't be right if a scammer got into one.
  const broken = connected || did('remote_access') || did('installed_something');
  const device = input.device === 'none' && (link || broken) ? 'not_sure' : input.device;
  const noDevice = device === 'none';
  // Someone may be in the device: treat it as unsafe until it has been checked.
  const suspect = !broken && !noDevice && (unsure || still === 'not_sure');
  const unsafe = broken || suspect;
  const safeDevice = input.other_safe_device === 'yes';
  const ringBank = unsafe || what.size > 1 || (what.size === 1 && !did('shared_password') && !did('sent_identity_documents'));

  const steps = [];
  const sources = [];
  const add = (item, ...facts) => { steps.push(item); sources.push(...facts); };

  if (courier) add(step('Now', 'do_not_open_door', 'Don’t open the door', 'Stay indoors and keep hold of your card, cash and phone. If they are at the door or won’t leave, ring 999. Your bank and the police never send someone to collect them.'), 'courier');
  if (still !== 'neither' && still !== 'still_connected') {
    add(step('Now', 'hang_up', still === 'not_sure' ? 'If anyone is still on the phone, hang up' : 'Hang up', 'You don’t need to explain. On a landline they can stay on the line, so use a mobile next. If you only have the landline, wait five minutes, then ring a friend first to check the line is clear.'), 'line_held_open');
  }
  if (unsafe) {
    const computer = 'Turn off its Wi-Fi or pull out its network cable. Leave the router on, because the home phone may need it.';
    const phone = 'End any screen sharing, then turn off Wi-Fi and mobile data.';
    add(step('Now', 'disconnect', 'Cut the scammer’s connection', `If you are reading this on that device, write down ${FACTS.bank_159.value} first. ${{ computer, phone_or_tablet: phone }[device] ?? `Computer: ${computer} Phone or tablet: ${phone}`} If you can’t find how, hold the power button until it turns off. Don’t let this hold up the next step.`), 'disconnect');
  }
  const cleanPhone = noDevice ? 'Use a mobile if you can, or the landline once the line is clear.' : 'Use a phone the scammer hasn’t been on.';
  if (did('read_out_gift_card_codes')) add(step('Now', 'ring_card_company', 'Ring the gift card company', `${cleanPhone} Find the number on the card or the company’s own website. Ask them to freeze any balance, and keep the card and receipt.`));
  if (ringBank) {
    const borrow = safeDevice || noDevice ? '' : courier ? ' If you haven’t got one, use a landline once the line is clear.' : ' If you haven’t got one, borrow one from someone you trust or go to a branch.';
    const moved = did('moved_money_to_own_account');
    add(step('Now', 'ring_bank', moved ? 'Ring both banks' : 'Ring your bank', `${cleanPhone}${borrow} Ring ${FACTS.bank_159.value}, or the number on your card if your bank isn’t on it. Say it was a scam and ask them to stop payments and protect your accounts.${moved ? ' Do this with both banks: the one the money left and the one it went to.' : ''}${did('courier_been') ? ' Tell them what you handed over, so they can cancel your cards.' : ''}${helping ? ' The account holder needs to speak, so sit with them.' : ''} Mention any illness, age or memory problems, because extra protection can apply.`), 'bank_159');
  }
  if (work) add(step('Now', 'tell_work_it', 'Tell the IT team', 'Ring your work or school IT team now. They can protect other people too.'));

  if (unsafe && owner === 'someone_elses' && !helping) add(step('Now', 'tell_owner', 'Tell the owner of the device', 'Their saved passwords and banking could be at risk too. They should ring their own bank and change their passwords.'));

  const waits = unsafe && !safeDevice;
  const secure = did('shared_password') || did('shared_bank_login') || unsafe || unsure
    ? step(waits ? 'Today' : 'Now', 'secure_accounts', 'Change your passwords, email first', `${waits ? 'If you can borrow a device from someone you trust, do this now. If you can’t, wait until this one is clean.' : 'Use a device the scammer hasn’t been in.'} In your email settings, look for forwarding rules or devices you don’t recognise. Take a photo of them, then remove them. Set a new email password and turn on two-step sign-in. ${did('shared_password') ? 'Then change the password you gave away, everywhere you used it.' : did('shared_bank_login') ? 'Then change the bank login you gave away, and any account that used the same password.' : 'Then do the same for banking, shopping and anything that used the same password.'}`)
    : null;
  if (secure) sources.push('secure_accounts');
  if (secure && !waits) steps.push(secure);

  add(step('Today', 'keep_evidence', 'Keep the evidence', `Don’t delete messages, emails or call records.${link && what.size === 0 && !unsafe ? '' : ' Write down names, numbers, times and amounts while they are fresh.'}${broken ? ' Take photos of anything left on the screen.' : ''}`));
  if (what.size > 0 || unsafe) {
    const [text, facts] = reporting(nation);
    add(step('Today', 'report', 'Report it', text), ...facts);
  }
  if (unsafe || link) add(step('Today', 'clean_device', work ? 'Leave the device for the IT team' : broken ? 'Clean the device' : 'Check the device', cleaning({ device, owner, broken, suspect })), 'clean_device');
  if (secure && waits) steps.push(secure); // With no other safe device, passwords come after the clean-up.

  if (did('sent_identity_documents') || unsure) add(step('This week', 'cifas', 'Consider Cifas Protective Registration', `${unsure && !did('sent_identity_documents') ? 'If ID or personal details were shared, it' : 'It'} asks lenders to make extra checks before opening credit in your name. It costs ${FACTS.cifas.value}.`), 'cifas');
  add(step('This week', 'watch_recovery_scams', 'Watch for “we can get your money back” calls', 'People who have been scammed are sometimes contacted again. Never pay a fee up front to get money back.'), 'recovery_scams');
  add(step('Any time', 'get_support', 'Get support', `This is ${helping ? 'not their fault' : 'not your fault'}. To talk to someone, ring ${support(nation)}, or Samaritans on ${FACTS.samaritans.value} at any hour.`), 'victim_support', 'samaritans');

  const notes = [];
  if (!ringBank) notes.push(`If any money has moved, or what you shared could open your bank account, ring your bank now on ${FACTS.bank_159.value} or the number on your card.`);
  if (link) { notes.push(`Forward a scam text to ${FACTS.forward_scams.value.text} and a scam email to ${FACTS.forward_scams.value.email}.`); sources.push('forward_scams'); }
  if (link && what.size === 0) notes.push('If you typed anything in after opening the link, say what it was, because the plan changes.');
  if (helping) notes.push('“You” here means the person who was scammed. Stay with them if you can.');
  if (helping && unsafe && owner === 'someone_elses') notes.push('If the device belongs to someone else, tell them too, because their passwords and banking could be at risk.');
  if (did('paid_someone') || did('shared_card_details') || did('moved_money_to_own_account')) notes.push('Ask about the refund rules next, because time limits apply.');

  const ask = [];
  if (nation === 'not_sure') ask.push('Which part of the UK is this in?');
  if (unsure) ask.push('Did anyone get into a device, was any money sent, or were any details shared?');
  if (device === 'not_sure' && (unsafe || link)) ask.push('Which device was involved: a computer, or a phone or tablet?');

  return {
    headline: `Your plan: start with “${steps[0].title}”`,
    alert: 'If anyone feels in danger, ring 999 now.',
    steps, notes, ask, sources,
    service: (unsafe || link) && !work ? serviceLine(`Once the urgent steps are done, you can ring ${PHONE} for advice on cleaning the device. It won’t ring you first, and it will never ask for remote access on that call.`, '/virus-malware-removal/') : undefined,
  };
}

const AFTER = `Banks normally have ${FACTS.bank_reply_days.value} days to answer one about a scam. If they don’t, or you disagree, go to the free Financial Ombudsman Service within ${FACTS.ombudsman_months.value} months of the final reply.`;
const OMBUDSMAN = `Make a formal complaint. ${AFTER}`;
const TRADER = 'If this was a genuine trader who didn’t deliver, it is a dispute and not a scam claim. Ask the trader first, then your card company or bank.';
const RULES_START = FACTS.claim_start.value;

const state = (deadline, today) => (today < deadline ? 'open' : today === deadline ? 'last_day' : 'passed');
const say = {
  open: (d) => `Ring your bank today. The final time limit is ${longDate(d)}`,
  last_day: (d) => `Ring your bank today. The time limit ends today, ${longDate(d)}`,
  passed: (d) => `Ring your bank today anyway. The usual time limit passed on ${longDate(d)}`,
};
const refundStep = (id, title, text) => ({ id, title, text });
const complain = refundStep('complain', 'If the bank says no', OMBUDSMAN);
const reportInApp = refundStep('report_in_app', 'Report the payment in the app', 'Use the app’s own help page to open a dispute or report a scam. Don’t search online for its phone number, because scammers post fake ones.');
const lateNote = 'A passed deadline doesn’t mean the end. Ask the bank to look at it, then ask the Ombudsman if you disagree.';

function authorised(input, today) {
  const { how_paid: how, went_to: to, first_payment: first, last_payment: last } = input;

  // 3. Own account or crypto wallet
  if (to === 'my_own_account' || to === 'crypto_wallet') {
    return {
      rule: 3, status: 'no_set_deadline', headline: 'Outside the bank transfer refund rules, but still worth chasing',
      reason: `Those rules don’t cover money you moved to ${to === 'my_own_account' ? 'an account in your own name' : 'a crypto wallet'}. Your bank may still have missed warning signs.`,
      steps: [
        ...(how === 'payment_app' ? [reportInApp] : []),
        refundStep('ring_bank', 'Tell every bank and exchange involved now', `Include the bank it left, ${to === 'my_own_account' ? 'the account it went to, and wherever it went next' : 'and the crypto exchange'}. Ask them to stop or trace it.${how === 'credit_card' || how === 'debit_card' ? ' Ask the card company about a chargeback too.' : ''}`),
        complain,
      ],
      notes: to === 'my_own_account' ? ['If the money then went to someone else, check that payment separately, because refund rules and a time limit may apply to it.'] : [],
      sources: ['outside_rules', 'ombudsman_months'],
    };
  }
  // 4. Card
  if (how === 'credit_card' || how === 'debit_card') {
    return {
      rule: 4, status: 'act_now', headline: 'Ask your card company for a chargeback now',
      reason: 'Card payments aren’t covered by the bank transfer rules. A chargeback asks the seller’s bank to return the money, and its time limits are short.',
      steps: [
        refundStep('ring_card_company', 'Ring your card company today', 'Use the number on the card. Ask for a chargeback and ask how long you have.'),
        ...(how === 'credit_card' ? [refundStep('section_75', 'Ask about Section 75 as well', `It can cover a credit card purchase over ${FACTS.section_75.value.over} and up to ${FACTS.section_75.value.upTo}.`)] : []),
        complain,
      ],
      notes: [TRADER], sources: ['outside_rules', ...(how === 'credit_card' ? ['section_75'] : []), 'ombudsman_months'],
    };
  }
  // 5. Cash, gift card, overseas, payment app or not sure
  if (how !== 'uk_bank_transfer') {
    return {
      rule: 5, status: 'act_now', headline: how === 'payment_app' ? 'Report it in the app now, then ring your bank' : 'Ring the bank or card company now and ask which rules apply',
      reason: { cash: 'Cash isn’t covered by the bank transfer rules, but the bank may still help.', gift_card: 'Gift cards aren’t covered by the bank transfer rules, but the card company may be able to freeze what is left.', overseas_transfer: 'Transfers to another country aren’t covered by the UK transfer rules, but the bank can try to recall one.', payment_app: 'Payment apps such as PayPal have their own rules, and the card or bank behind the app may have others.', not_sure: 'The rules depend on how it was paid, so ask the bank to check.' }[how],
      steps: [
        ...(how === 'payment_app' ? [reportInApp] : []),
        refundStep('ring_bank', how === 'gift_card' ? 'Ring the gift card company, then your bank' : 'Ring your bank today', 'Say it was a scam and ask them to stop, recall or freeze what they can.'),
        complain,
      ],
      notes: how === 'not_sure' ? [`If it was a UK bank transfer, a ${FACTS.claim_months.value}-month limit may apply, so don’t wait.`] : [],
      sources: ['outside_rules', 'ombudsman_months'],
    };
  }
  const elsewhere = to === 'not_sure' ? ['If the money went to an account in your own name or a crypto wallet, these refund rules don’t apply. Tell the bank either way.'] : [];
  // 6. UK transfer before the refund rules began
  if (last && last < RULES_START) {
    return {
      rule: 6, status: 'no_set_deadline', headline: 'Complain to your bank, then go to the Ombudsman',
      reason: `The refund rules cover payments from ${longDate(RULES_START)}. Yours was earlier, so it is handled as a complaint.`,
      steps: [refundStep('complain_bank', 'Make a formal complaint to your bank today', 'Say it was a scam, when you paid, and why you think the bank should have spotted it.'), refundStep('ombudsman', 'If the bank says no', AFTER)],
      notes: [
        ...(last >= FACTS.voluntary_code.value ? ['Many banks had signed a voluntary refund code that ran from May 2019 until then. Ask if yours had.'] : []),
        `You usually need to complain within ${FACTS.complaint_years.value.event} years of the payment, or ${FACTS.complaint_years.value.aware} years of realising there was a problem.`, ...elsewhere,
      ],
      sources: ['claim_start', ...(last >= FACTS.voluntary_code.value ? ['voluntary_code'] : []), 'ombudsman_months'],
    };
  }
  // 7. UK transfer under the refund rules
  const deadline = last && addMonths(last, FACTS.claim_months.value);
  const status = deadline ? state(deadline, today) : 'date_needed';
  return {
    rule: 7, status, deadline,
    headline: deadline ? say[status](deadline) : `Ring your bank today. The limit is ${FACTS.claim_months.value} months from the last payment`,
    reason: `Scam payments from ${longDate(RULES_START)} have refund rules if they went by normal UK bank transfer to an account in someone else’s control. The limit is ${FACTS.claim_months.value} months from the last payment in the scam.`,
    steps: [
      refundStep('claim', 'Ring your bank today and say you want to make a scam refund claim', `The bank normally decides within ${FACTS.claim_days.value.usual} working days, or ${FACTS.claim_days.value.most} at most.`),
      complain,
    ],
    notes: [
      `The most a claim can cover is ${FACTS.claim_cap.value}. The bank may keep up to ${FACTS.claim_excess.value}, but not from a vulnerable customer.`,
      'The bank can refuse if it proves you were extremely careless, but not if you were vulnerable at the time.',
      ...(status === 'passed' ? [lateNote] : []),
      ...((first && first < RULES_START) || !last ? [`Payments made before ${longDate(RULES_START)} aren’t covered by these rules. Complain about those to the bank separately.`] : []),
      ...elsewhere, TRADER,
    ],
    ask: last ? [] : ['When was the last payment made?'],
    sources: ['claim_months', 'claim_start', 'claim_cap', 'claim_excess', 'ombudsman_months'],
  };
}

// Rule 1. The 13-month limit is for payments from a bank account. Credit cards have their
// own rules, and cash, gift cards and apps don't work this way, so no date is given for them.
const NO_DATE = ['credit_card', 'cash', 'gift_card', 'payment_app'];

function unauthorised(input, today) {
  const { how_paid: how, first_payment: first, last_payment: last } = input;
  if (NO_DATE.includes(how)) {
    const app = how === 'payment_app';
    const card = how === 'credit_card';
    return {
      rule: 1, status: 'act_now', headline: card ? 'Tell your card company now that you didn’t make the payment' : app ? 'Report it in the app now, then tell your bank' : 'Report it now, because someone else used your money',
      reason: { credit_card: 'Credit cards have their own rules for payments you didn’t make, so don’t assume you are too late.', payment_app: 'The app and the bank or card behind it can both look into it.', gift_card: 'The gift card company may be able to freeze what is left.', cash: `If the cash was taken out of a cash machine with your card, tell the bank as soon as you can, and within ${FACTS.unauthorised_months.value} months. It counts as a payment you didn’t make. Cash taken from you in person is a matter for the police.` }[how],
      steps: [
        ...(app ? [refundStep('report_in_app', 'Report the payment in the app', 'Say you didn’t make it, and change the app’s password.')] : []),
        ...(how === 'gift_card' ? [refundStep('ring_card_company', 'Ring the gift card company', 'Ask them to freeze any balance. Keep the card and receipt.')] : []),
        refundStep('ring_bank', card ? 'Ring the card company' : 'Ring your bank', 'Say “I didn’t make or authorise this payment”, and ask them to stop any more.'),
        complain,
      ],
      notes: [], ask: [], sources: [...(card ? ['credit_card_rules'] : how === 'cash' ? ['unauthorised_months'] : []), 'ombudsman_months'],
    };
  }
  const lastLimit = last && addMonths(last, FACTS.unauthorised_months.value);
  const from = first ?? last;
  const deadline = from && addMonths(from, FACTS.unauthorised_months.value);
  let status = deadline ? state(deadline, today) : 'date_needed';
  if (status === 'passed' && last && state(addMonths(last, FACTS.unauthorised_months.value), today) !== 'passed') status = 'passed_for_first';
  if (status === 'passed' && first && !last) status = 'passed_for_first';
  const anyCard = how === 'not_sure' ? ['This limit is for payments from a bank account. Credit cards have different rules, so don’t assume you are too late.'] : [];
  return {
    rule: 1, status, deadline,
    headline: !deadline ? 'Ring your bank now and say you didn’t make the payment' : status === 'passed_for_first' ? `Ring your bank today. The limit for the first payment passed on ${longDate(deadline)}, but later ones may still be open` : say[status](deadline),
    reason: `When someone else makes a payment from your account, tell the bank as soon as you can, and within ${FACTS.unauthorised_months.value} months of each payment.`,
    steps: [
      refundStep('ring_bank', 'Ring your bank now', 'Say “I didn’t make or authorise this payment”. List every payment you don’t recognise.'),
      complain,
    ],
    notes: [
      ...(deadline && first && last && first !== last ? [`The date is for the first payment, made on ${longDate(first)}. Each later payment has its own limit, and the limit for the last one is ${lastLimit === today ? 'today' : longDate(lastLimit)}.`] : []),
      ...anyCard,
      ...(deadline && !first ? ['This assumes one payment. If there was an earlier payment, its limit runs out sooner.'] : []),
      ...(status === 'passed' || status === 'passed_for_first' ? [lateNote] : []),
    ],
    ask: [...(deadline ? [] : ['When was the first payment made?']), ...(first && !last ? ['When was the last payment made?'] : [])],
    sources: ['unauthorised_months', 'ombudsman_months'],
  };
}

export function checkRefund(input, today = ukToday()) {
  const { who_paid: who, first_payment: first, last_payment: last } = input;
  if (first && last && first > last) throw new InputError('The first payment must be on or before the last payment. Check the two dates.');
  const caveat = 'This explains the rules. It can’t say what the bank will decide.';
  const finish = (r) => ({ ...r, notes: [...(r.notes ?? []), caveat] });
  if (who === 'someone_else') return finish(unauthorised(input, today));
  if (who === 'i_did') return finish(authorised(input, today));

  // 2. Not sure who made it: show both, and work to the earlier date
  const a = unauthorised(input, today);
  const b = authorised(input, today);
  const deadline = [a.deadline, b.deadline].filter(Boolean).sort()[0];
  const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
  const outcome = (x) => `${x.deadline ? `the limit is ${longDate(x.deadline)}. ` : ''}${x.reason}`;
  const other = [...b.steps, ...a.steps].filter((x, i, all) => !['ring_bank', 'complain', 'claim'].includes(x.id) && all.findIndex((y) => y.id === x.id) === i);
  return finish({
    rule: 2, status: a.status, deadline,
    headline: b.status === 'act_now' || !deadline ? 'Ring your bank or card company today. Some time limits are short' : a.headline,
    reason: `Different rules apply depending on whether you made the payment, so let the bank work that out.${deadline && deadline >= today ? ' Work to the earlier limit.' : ''}`,
    steps: [refundStep('ring_bank', 'Ring your bank or card company now', 'Say “I’m not sure I authorised this payment, please investigate it”.'), ...other, ...(other.some((x) => x.id === 'ombudsman') ? [] : [complain])],
    notes: [
      `If you didn’t make it: ${lower(outcome(a))}`, ...a.notes,
      `If you did make it: ${lower(outcome(b))}`, ...(b.notes ?? []),
    ].filter((n, i, all) => all.indexOf(n) === i),
    ask: [...new Set([...a.ask, ...(b.ask ?? [])])],
    sources: [...a.sources, ...b.sources],
  });
}
