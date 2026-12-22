import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import worker from '../src/index.js';
import { SERVERS } from '../src/servers/index.js';
import { BANNED, oldApp, newApp } from './helpers.mjs';

// One good call for each tool.
const CALLS = {
  estimate_recovery_odds: { what_happened: 'bin_emptied', where: 'windows_pc' },
  check_deleted_file_window: { service: 'OneDrive', days_since_deletion: 12 },
  build_scam_action_plan: { what_happened: ['remote_access'], still_happening: 'on_the_call' },
  check_refund_deadline: { who_paid: 'i_did', how_paid: 'uk_bank_transfer', last_payment: '2026-12-01' },
  predict_weak_rooms: { home: 'house', built: 'before_1945', rooms: [{ room: 'kitchen', walls: 2, floors: 0 }] },
  compare_router_spots: { home: 'house', built: 'before_1945', spots: [{ spot: 'hall', rooms: [{ room: 'kitchen', walls: 1, floors: 0 }] }, { spot: 'living_room', rooms: [{ room: 'kitchen', walls: 3, floors: 0 }] }] },
  build_goodbye_checklist: { owner: 'mine', state: 'works', system: 'windows_11', plan: 'sell' },
  find_recycling_route: { buying_replacement: 'yes' },
};

for (const def of SERVERS) {
  test(`${def.title}: both kinds of app can list and call every tool`, async () => {
    for (const app of [oldApp, newApp]) {
      const { body } = await app(worker, `/mcp/${def.slug}`, 'tools/list', {});
      assert.deepEqual(body.result.tools.map((t) => t.name), def.tools.map((t) => t.name));
      for (const t of body.result.tools) {
        assert.equal(t.inputSchema.additionalProperties, false);
        for (const p of Object.values(t.inputSchema.properties)) assert.ok(p.description?.length > 5, t.name);
        assert.ok(CALLS[t.name], `no example for ${t.name}`);
        const r = await app(worker, `/mcp/${def.slug}`, 'tools/call', { name: t.name, arguments: CALLS[t.name] });
        assert.ok(!r.body.result.isError, r.body.result.content?.[0].text);
        assert.match(r.body.result.content[0].text, /^# /);
        const bad = await app(worker, `/mcp/${def.slug}`, 'tools/call', { name: t.name, arguments: {} });
        assert.match(bad.body.result.content[0].text, /missing/);
      }
    }
  });
  test(`${def.title}: registry entry matches the code`, () => {
    const entry = JSON.parse(readFileSync(new URL(`../servers/${def.slug}/server.json`, import.meta.url)));
    assert.equal(entry.name, `uk.co.berkshireitservices/${def.slug}`);
    assert.equal(entry.title, def.title);
    assert.equal(entry.description, def.description);
    assert.ok(entry.description.length <= 100, `${entry.description.length} characters`);
    assert.equal(entry.version, def.version);
    assert.equal(entry.remotes[0].url, `https://berkshireitservices.co.uk/mcp/${def.slug}`);
    assert.equal(entry.websiteUrl, `https://berkshireitservices.co.uk/tools/${def.slug}/`);
  });
}

test('the businesses are kept separate in every file of the repo', () => {
  const root = new URL('../', import.meta.url);
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).trim().split('\n').filter((f) => f !== 'package-lock.json');
  assert.ok(files.length > 20);
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, root), 'utf8'), BANNED, f);
});
