// Every outside fact the tools rely on, where it came from and when it was checked.
// Recheck every three months, starting with the scam numbers and refund limits.
const on = '2026-12-22';
const fact = (value, name, source, checked = on) => ({ value, name, source, checked });

const MS = 'https://support.microsoft.com/en-us/windows';
const PSR = 'https://www.psr.org.uk/information-for-consumers';

export const FACTS = {
  // Deleted files: how many days each service keeps them
  onedrive: fact(30, 'Microsoft: restoring deleted OneDrive files', 'https://support.microsoft.com/en-us/office/restore-deleted-files-or-folders-in-onedrive-949ada80-0026-4db3-a953-c99083e6a84f'),
  google_drive: fact(30, 'Google: deleting and restoring Drive files', 'https://support.google.com/drive/answer/2375102?hl=en-GB'),
  google_drive_restore: fact('Open Bin, then restore the file', 'Google: restoring Drive files', 'https://support.google.com/drive/answer/1716222'),
  icloud_drive: fact(30, 'Apple: recovering deleted iCloud Drive files', 'https://support.apple.com/en-gb/111763'),
  icloud_photos: fact(30, 'Apple: recovering deleted photos', 'https://support.apple.com/124460'),
  google_photos: fact(30, 'Google: deleting and restoring photos', 'https://support.google.com/photos/answer/6128858?hl=en-GB'),
  dropbox: fact(30, 'Dropbox: how long deleted files are kept', 'https://help.dropbox.com/en-gb/files-folders/restore-delete/data-retention-policy'),
  onedrive_versions: fact(30, 'Microsoft: earlier versions of a OneDrive file', 'https://support.microsoft.com/en-us/onedrive/restore-a-previous-version-of-a-file-stored-in-onedrive'),
  google_versions: fact({ days: 30, copies: 100 }, 'Google: earlier versions of a Drive file', 'https://support.google.com/drive/answer/2409045?hl=en'),
  windows_versions: fact('Restore previous versions', 'Microsoft: File History', `${MS}/experience/backup-recovery/backup-and-restore-with-file-history`),
  mac_versions: fact('File > Revert To > Browse All Versions', 'Apple: earlier versions of a Mac document', 'https://support.apple.com/en-gb/guide/mac-help/mh40710/mac'),
  windows_file_recovery: fact('Windows File Recovery', 'Microsoft: Windows File Recovery', `${MS}/windows-file-recovery-61f5b28a-f5b8-3cc2-0f8e-a63cb4e1d4c4`),
  ssd_clears: fact('Windows tells the drive which space it can clear', 'Microsoft: how Windows tells drives to clear space', 'https://learn.microsoft.com/windows/win32/w8cookbook/new-api-allows-apps-to-send--trim-and-unmap--hints-to-storage-media'),
  failing_drive: fact('Turn it off and run no software', 'Seagate: data loss questions', 'https://www.seagate.com/files/www-content/services-software/en-gb/docs/data-loss-faq-tp-638-1-1206-gb.pdf'),

  // Scams
  bank_159: fact('159', 'Stop Scams UK: 159', 'https://www.stopscamsuk.org.uk/159'),
  report_fraud: fact('0300 123 2040', 'Report Fraud', 'https://www.reportfraud.police.uk/contact-us/'),
  report_scotland: fact('101', 'Report Fraud: who to report to', 'https://www.reportfraud.police.uk/should-i-report-to-report-fraud/'),
  report_ni: fact('101 if it is happening now, was in the last 24 hours, the victim is vulnerable, or you know who did it and they live in Northern Ireland', 'Police Service of Northern Ireland: reporting fraud', 'https://www.psni.police.uk/crime/fraud/Reporting-Fraud/'),
  victim_support: fact({ england_wales: '0808 1689 111', scotland: '0800 160 1985', belfast: '028 9024 3133', foyle: '028 7137 0086' }, 'Stop! Think Fraud: support after fraud', 'https://stopthinkfraud.campaign.gov.uk/recovery-from-fraud/get-support-after-fraud/'),
  samaritans: fact('116 123', 'Citizens Advice: dealing with the effects of scams', 'https://www.citizensadvice.org.uk/scotland/consumer/scams/get-help-dealing-with-the-effects-of-scams/'),
  courier: fact("Don't open the door. Ring 999 if in danger", 'Take Five: courier fraud', 'https://www.takefive-stopfraud.org.uk/protect-yourself/courier-fraud/'),
  line_held_open: fact('Wait five minutes or use a different phone', 'Report Fraud: courier fraud', 'https://www.reportfraud.police.uk/courier-fraud/'),
  disconnect: fact('Disconnect, then ring the bank', 'Which?: remote access scams', 'https://www.which.co.uk/news/article/remote-access-scams-the-call-that-could-wipe-out-your-life-savings-aUojD8g58hNe'),
  secure_accounts: fact('Email first, and check forwarding rules', 'NCSC: recovering a hacked account', 'https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account'),
  clean_device: fact('Update, scan, and wipe only if it cannot be cleaned', 'NCSC: infected devices', 'https://www.ncsc.gov.uk/section/respond-recover/citizen-infected-devices'),
  forward_scams: fact({ text: '7726', email: 'report@phishing.gov.uk' }, "GOV.UK: what to do if you've been scammed", 'https://www.gov.uk/report-suspicious-emails-websites-phishing/what-to-do-if-youve-been-scammed'),
  recovery_scams: fact('Victims are sometimes contacted again', 'Report Fraud: recovery fraud', 'https://www.reportfraud.police.uk/fraud-recovery-fraud/'),
  cifas: fact('£30 for two years', 'Cifas Protective Registration', 'https://www.cifas.org.uk/pr'),
  claim_months: fact(13, 'PSR: bank transfer scam refund policy', 'https://www.psr.org.uk/media/rhelv4op/ps25-5-app-scams-reimbursement-consolidated-policy-statement-may-2025.pdf'),
  claim_start: fact('2024-10-07', 'PSR: bank transfer scam protections', `${PSR}/app-fraud-reimbursement-protections/`),
  claim_cap: fact('£85,000', 'PSR: bank transfer scam protections', `${PSR}/app-fraud-reimbursement-protections/`),
  claim_excess: fact('£100', 'PSR: bank transfer scam protections', `${PSR}/app-fraud-reimbursement-protections/`),
  claim_days: fact({ usual: 5, most: 35 }, 'PSR: bank transfer scam protections', `${PSR}/app-fraud-reimbursement-protections/`),
  unauthorised_months: fact(13, 'Payment Services Regulations 2017, regulation 74', 'https://www.legislation.gov.uk/uksi/2017/752/regulation/74'),
  ombudsman_months: fact(6, 'Financial Ombudsman Service: time limits', 'https://www.financial-ombudsman.org.uk/consumers/expect/time-limits'),
  bank_reply_days: fact(15, 'Financial Ombudsman Service: time limits', 'https://www.financial-ombudsman.org.uk/consumers/expect/time-limits'),
  complaint_years: fact({ event: 6, aware: 3 }, 'Financial Ombudsman Service: time limits', 'https://www.financial-ombudsman.org.uk/consumers/expect/time-limits'),
  section_75: fact({ over: '£100', upTo: '£30,000' }, 'Consumer Credit Act 1974, section 75', 'https://www.legislation.gov.uk/ukpga/1974/39/section/75'),
  credit_card_rules: fact('Credit cards follow different rules from the 13-month limit', 'Payment Services Regulations 2017, regulation 64', 'https://www.legislation.gov.uk/uksi/2017/752/regulation/64'),
  voluntary_code: fact('2019-05-01', 'PSR: the voluntary refund code', 'https://www.psr.org.uk/our-work/app-scams/the-contingent-reimbursement-model-crm-code/'),
  outside_rules: fact('Card, cash, overseas and own-account payments are outside the transfer rules', 'Financial Ombudsman Service: scam payments', 'https://www.financial-ombudsman.org.uk/consumers/complaints-can-help/fraud-scams/scams-youve-tricked-making-payment'),

  // Wi-Fi: signal lost in dB at [2.4 GHz, 5 GHz]. Some halves are estimates built on
  // the source: brick at 5 GHz (measured near 2 GHz), block (measured below 2.7 GHz,
  // raised for safety), stone at 2.4 GHz, and foil (tests ran from about 5 to over 40).
  wall_plasterboard: fact([3, 5], 'NIST: signal loss measured through walls', 'https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir6055.pdf'),
  wall_brick: fact([5, 7], 'NIST: signal loss measured through walls', 'https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir6055.pdf'),
  wall_double_brick: fact([9, 12], 'NIST: signal loss measured through walls', 'https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir6055.pdf'),
  wall_block: fact([6, 10], 'Aalborg University: building material losses', 'https://vbn.aau.dk/ws/files/287592036/mat_attenuation_VBN.pdf'),
  wall_stone: fact([18, 28], 'ITU-R P.2346-1: building material losses', 'https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-P.2346-1-2016-PDF-E.pdf'),
  floor_timber: fact([5, 7], 'ITU-R P.1238-12: indoor signal loss', 'https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.1238-12-202308-I!!PDF-E.pdf'),
  floor_concrete: fact([10, 13], 'ITU-R P.1238-12: indoor signal loss', 'https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.1238-12-202308-I!!PDF-E.pdf'),
  foil: fact([20, 20], 'ComReg: building materials and mobile signal', 'https://comreg.ie/publication-download/the-effect-of-building-materials-on-indoor-mobile-performance'),
  router_power: fact([20, 23], 'Ofcom: Wi-Fi power limits', 'https://www.ofcom.org.uk/__data/assets/pdf_file/0028/84970/ir-2030.pdf'),
  signal_levels: fact('Apple devices look for a better signal from about -70 to -75 dBm', 'Apple: how devices move between Wi-Fi points', 'https://support.apple.com/102002'),

  // Old computers
  windows_reset: fact('Reset PC, Remove everything, Clean data', 'Microsoft: reset your PC', `${MS}/experience/backup-recovery/reset-your-pc`),
  unlink_pc: fact('Remove the PC from your Microsoft account', 'Microsoft: before you recycle, sell or give away a PC', 'https://support.microsoft.com/en-us/accounts-billing/security/before-you-recycle-sell-or-gift-your-xbox-or-windows-pc'),
  windows_10_updates: fact('2027-10-12', 'Microsoft: Windows 10 extended updates', 'https://www.microsoft.com/en-gb/windows/extended-security-updates'),
  old_windows: fact('Windows 7 and 8.1 get no updates', 'Microsoft: Windows end of support', 'https://www.microsoft.com/en-us/windows/end-of-support'),
  mac_erase: fact('Erase All Content and Settings', 'Apple: erase your Mac', 'https://support.apple.com/en-gb/102664'),
  mac_remove: fact('Remove This Device', 'Apple: removing a device in iCloud', 'https://support.apple.com/en-gb/guide/icloud/mmfc0eeddd/icloud'),
  apple_after_death: fact('Apple can remove the lock after a death', 'Apple: a deceased family member’s Apple Account', 'https://support.apple.com/en-us/102431'),
  mac_recovery: fact('Starting from macOS Recovery', 'Apple: how to start from macOS Recovery', 'https://support.apple.com/102518'),
  chromebook_reset: fact('Powerwash', 'Google: reset a Chromebook', 'https://support.google.com/chromebook/answer/183084?hl=en-GB'),
  mac_older: fact('Sign out, erase and reinstall from macOS Recovery', 'Apple: before you sell or give away your Mac', 'https://support.apple.com/en-us/102773'),
  before_selling: fact('Back up, list accounts and test sign-in codes', 'NCSC: buying and selling second-hand devices', 'https://www.ncsc.gov.uk/guidance/buying-selling-second-hand-devices'),
  adobe: fact('Help, then Sign Out', 'Adobe: signing out on a computer', 'https://helpx.adobe.com/download-install/apps/licensing-activation/activate-deactivate-apps/deactivate-adobe-app.html'),
  ico_delete: fact('Check how a recycler deletes data', 'ICO: deleting your data from devices', 'https://cy.ico.org.uk/for-the-public/online/deleting-your-data-from-computers-laptops-and-other-devices/'),
  swollen_battery: fact("Don't use or charge it", 'Scottish Fire and Rescue Service: lithium-ion batteries', 'https://www.firescotland.gov.uk/at-home/lithium-ion-batteries'),
  takeback: fact('The seller must provide or fund a free route', 'GOV.UK: retailer take-back rules', 'https://www.gov.uk/electricalwaste-producer-supplier-responsibilities'),
  small_items_cm: fact(25, 'GOV.UK: in-store take-back', 'https://www.gov.uk/electricalwaste-producer-supplier-responsibilities/take-back-waste-in-store'),
  recycle_finder: fact('Recycle Your Electricals postcode finder', 'Recycle Your Electricals: computers', 'https://recycleyourelectricals.org.uk/how-to-recycle-electronics/what-electronics-can-be-recycled/recycle-laptops-and-computers/'),
};
