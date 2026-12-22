import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { practice, practiceApp, passed, post, read, oldApp, newApp } from './helpers.mjs';

const P = '/mcp/practice';
const init = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } };
const open = (h) => assert.equal(h.get('access-control-allow-origin'), '*');

test('a 2025 app can connect, list and call', async () => {
  const a = await oldApp(practiceApp, P, 'initialize', init);
  assert.equal(a.status, 200); open(a.headers);
  assert.equal(a.body.result.serverInfo.name, 'practice');
  assert.equal(a.body.result.instructions, 'Practice.');
  const b = await oldApp(practiceApp, P, 'tools/list', {});
  assert.deepEqual(b.body.result.tools.map((t) => t.name), ['say_colour', 'break', 'pick']);
  assert.equal(b.body.result.tools[0].annotations.readOnlyHint, true);
  assert.deepEqual(b.body.result.tools[0].inputSchema.properties.colour.enum, ['red', 'dark_blue']);
  const c = await oldApp(practiceApp, P, 'tools/call', { name: 'say_colour', arguments: { colour: 'Dark Blue' } });
  assert.match(c.body.result.content[0].text, /You chose dark_blue/);
});

test('a 2026 app can discover, list and call', async () => {
  const a = await newApp(practiceApp, P, 'server/discover');
  assert.equal(a.status, 200); open(a.headers);
  assert.ok(a.body.result.supportedVersions.includes('2026-07-28'));
  const b = await newApp(practiceApp, `${P}/`, 'tools/list');
  assert.equal(b.body.result.tools.length, 3);
  const c = await newApp(practiceApp, P, 'tools/call', { name: 'say_colour', arguments: { colour: 'RED' } });
  assert.match(c.body.result.content[0].text, /You chose red/);
});

test('a bad choice comes back as a tool error the assistant can fix', async () => {
  for (const app of [oldApp, newApp]) {
    const r = await app(practiceApp, P, 'tools/call', { name: 'say_colour', arguments: { colour: 'green' } });
    assert.equal(r.body.result.isError, true);
    assert.match(r.body.result.content[0].text, /red/);
  }
});

test('an oversized request is refused while it is being read', async () => {
  const r = await post(practiceApp, P, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'x'.repeat(17000) } }));
  assert.equal(r.status, 413); open(r.headers);
  // No length header, endless body: must stop, not read for ever.
  let sent = 0;
  const body = new ReadableStream({ pull(c) { sent += 4096; c.enqueue(new Uint8Array(4096).fill(32)); } });
  const s = await practiceApp.fetch(new Request(`https://berkshireitservices.co.uk${P}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half' }), {});
  assert.equal(s.status, 413);
  assert.ok(sent < 65536, `read ${sent}`);
});

test('ten messages are allowed and eleven are not', async () => {
  const one = (id) => ({ jsonrpc: '2.0', id, method: 'tools/list', params: {} });
  const batch = (n) => Array.from({ length: n }, (_, i) => one(i + 1));
  const ok = await post(practiceApp, P, batch(10), { headers: { 'mcp-protocol-version': '2025-03-26' } });
  assert.equal(ok.status, 200);
  const no = await post(practiceApp, P, batch(11));
  assert.equal(no.status, 400); open(no.headers);
  assert.equal((await post(practiceApp, P, [])).status, 400);
});

test('broken JSON gets a clear 400', async () => {
  const r = await post(practiceApp, P, '{nope');
  assert.equal(r.status, 400); open(r.headers);
  assert.equal((await read(r)).error.code, -32700);
  for (const body of ['null', '3', '"x"', '[null]', '[[]]']) {
    const x = await post(practiceApp, P, body);
    assert.ok(x.status >= 400 && x.status < 500, `${body} gave ${x.status}`);
  }
});

test('the rate limit counts each message and answers 429', async () => {
  const seen = [];
  const env = { RATE_LIMITER: { limit: async ({ key }) => { seen.push(key); return { success: seen.length < 4 }; } } };
  const msg = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };
  const opt = { env, headers: { 'cf-connecting-ip': '192.0.2.1' } };
  assert.equal((await post(practiceApp, P, [msg, { ...msg, id: 2 }], opt)).status, 200);
  assert.equal(seen.length, 2);
  const r = await post(practiceApp, P, [msg, { ...msg, id: 2 }], opt);
  assert.equal(r.status, 429); open(r.headers);
  assert.equal(r.headers.get('retry-after'), '60');
});

test('a broken rate limiter does not take the tools down', async () => {
  const env = { RATE_LIMITER: { limit: async () => { throw new Error('down'); } } };
  assert.equal((await post(practiceApp, P, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }, { env })).status, 200);
});

test('browser pre-flight checks pass', async () => {
  const r = await practiceApp.fetch(new Request(`https://berkshireitservices.co.uk${P}`, { method: 'OPTIONS', headers: { 'access-control-request-headers': 'mcp-method' } }), {});
  assert.equal(r.status, 204); open(r.headers);
  for (const h of ['mcp-protocol-version', 'mcp-method', 'mcp-name', 'content-type']) assert.ok(r.headers.get('access-control-allow-headers').includes(h));
});

test('opening the address in a browser gives a short explanation', async () => {
  const r = await practiceApp.fetch(new Request(`https://berkshireitservices.co.uk${P}`), {});
  assert.equal(r.status, 405); open(r.headers);
  assert.match(await r.text(), /AI assistant/);
});

test('long-lived listening is refused, because the tools never change', async () => {
  const r = await newApp(practiceApp, P, 'subscriptions/listen', { notifications: { toolsListChanged: true } });
  assert.ok(r.body.error, JSON.stringify(r.body));
});

test('any other address goes back to the website', async () => {
  for (const p of ['/mcp/', '/mcp/nope', '/mcp/practice/extra', '/mcp/constructor']) {
    const r = await practiceApp.fetch(new Request(`https://berkshireitservices.co.uk${p}`), {});
    assert.equal(r.status, 404);
    assert.equal(passed.at(-1), p);
  }
});

test('the rate limit follows the person, not the tool', async () => {
  const seen = [];
  const env = { RATE_LIMITER: { limit: async ({ key }) => { seen.push(key); return { success: true }; } } };
  for (const ip of ['192.0.2.1', '192.0.2.2']) await post(practiceApp, P, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }, { env, headers: { 'cf-connecting-ip': ip } });
  assert.deepEqual(seen, ['192.0.2.1', '192.0.2.2']);
});
test('a fault inside a tool never shows its details', async () => {
  const r = await oldApp(practiceApp, P, 'tools/call', { name: 'break', arguments: {} });
  assert.equal(r.body.result.isError, true);
  assert.doesNotMatch(r.body.result.content[0].text, /inner detail|\bat \w+ \(|\.js/);
});
test('listening inside a batch does not lose the other answers', async () => {
  const r = await post(practiceApp, P, [{ jsonrpc: '2.0', id: 7, method: 'tools/list', params: {} }, { jsonrpc: '2.0', id: 8, method: 'subscriptions/listen', params: {} }], { headers: { 'mcp-protocol-version': '2025-03-26' } });
  assert.match(await r.text(), /say_colour/);
});
test('a stalled request is given up on', async () => {
  const slow = createApp([practice], { readTimeout: 50 });
  const r = await slow.fetch(new Request(`https://berkshireitservices.co.uk${P}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: new ReadableStream({}), duplex: 'half' }), {});
  assert.equal(r.status, 408);
});
test('a single choice is accepted where a list is expected, and field spellings work', async () => {
  const r = await oldApp(practiceApp, P, 'tools/call', { name: 'pick', arguments: { things: 'navy' } });
  assert.match(r.body.result.content[0].text, /dark_blue/);
});
