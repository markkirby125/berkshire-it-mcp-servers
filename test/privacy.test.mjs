import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceApp, post, oldApp, newApp } from './helpers.mjs';

test('nothing a caller sends appears in any log', async () => {
  const logged = [];
  const saved = {};
  for (const k of ['log', 'info', 'warn', 'error', 'debug', 'trace']) { saved[k] = console[k]; console[k] = (...a) => logged.push(a.map(String).join(' ')); }
  const err = process.stderr.write; process.stderr.write = (s) => { logged.push(String(s)); return true; };
  try {
    const args = { name: 'say_colour', arguments: { colour: 'SECRETWORD', card: 'SECRETWORD' } };
    await oldApp(practiceApp, '/mcp/practice', 'tools/call', args);
    await newApp(practiceApp, '/mcp/practice', 'tools/call', args);
    await newApp(practiceApp, '/mcp/practice', 'SECRETWORD', {});
    await post(practiceApp, '/mcp/practice', 'SECRETWORD{');
    await post(practiceApp, '/mcp/practice', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: 'SECRETWORD' });
  } finally { Object.assign(console, saved); process.stderr.write = err; }
  assert.deepEqual(logged.filter((l) => l.includes('SECRETWORD')), []);
});
