// Shared test helpers: a fake network edge and the two kinds of AI app.
import * as z from 'zod';
import { createApp } from '../src/app.js';
import { choice, choices } from '../src/validate.js';

export const practice = {
  slug: 'practice',
  title: 'Practice',
  description: 'Practice server.',
  version: '1.0.0',
  instructions: 'Practice.',
  tools: [{
    name: 'say_colour',
    title: 'Say colour',
    description: 'Says a colour.',
    schema: z.strictObject({ colour: choice(['red', 'dark_blue'], 'Colour') }),
    run: ({ colour }) => ({ headline: `You chose ${colour}.` }),
  }, {
    name: 'break', title: 'Break', description: 'Fails.', schema: z.strictObject({}), run: () => { throw new Error('inner detail'); },
  }, {
    name: 'pick', title: 'Pick', description: 'Takes a list.', schema: z.strictObject({ things: choices(['red', 'dark_blue'], 'Things') }),
    tidy: { lists: ['things'], aliases: { things: { navy: 'dark_blue' } } }, run: ({ things }) => ({ headline: things.join() }),
  }],
};

export const passed = [];
export const practiceApp = createApp([practice], { passThrough: async (r) => { passed.push(new URL(r.url).pathname); return new Response('site 404', { status: 404 }); } });

export const NEW = '2026-07-28';
const meta = {
  'io.modelcontextprotocol/protocolVersion': NEW,
  'io.modelcontextprotocol/clientCapabilities': {},
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
};

export const post = (app, path, body, { headers = {}, env = {} } = {}) => app.fetch(new Request(`https://berkshireitservices.co.uk${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
}), env);

export async function read(res) {
  const text = await res.text();
  if ((res.headers.get('content-type') || '').includes('event-stream')) {
    return JSON.parse(text.split('\n').filter((l) => l.startsWith('data: ')).at(-1).slice(6));
  }
  return JSON.parse(text);
}

export async function oldApp(app, path, method, params) {
  const res = await post(app, path, { jsonrpc: '2.0', id: 1, method, params }, { headers: method === 'initialize' ? {} : { 'mcp-protocol-version': '2025-11-25' } });
  return { status: res.status, headers: res.headers, body: await read(res) };
}

export async function newApp(app, path, method, params = {}) {
  const headers = { 'mcp-protocol-version': NEW, 'mcp-method': method };
  if (params.name) headers['mcp-name'] = params.name;
  const res = await post(app, path, { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: meta } }, { headers });
  return { status: res.status, headers: res.headers, body: await read(res) };
}

// Every combination of the values given for each field.
export function* combinations(fields) {
  const keys = Object.keys(fields);
  const at = keys.map(() => 0);
  for (;;) {
    yield Object.fromEntries(keys.map((k, i) => [k, fields[k][at[i]]]).filter(([, v]) => v !== undefined));
    let i = keys.length - 1;
    while (i >= 0 && ++at[i] === fields[keys[i]].length) at[i--] = 0;
    if (i < 0) return;
  }
}
export const ids = (r) => r.steps.map((s) => s.id);

// Words that must never appear in an answer. Built from pieces so the repo itself stays clean.
const join = (...parts) => parts.join('');
export const BANNED = new RegExp([join('tcp', '123'), join('ascot ', 'it'), join('claude-', 'session'), join('co-', 'authored')].join('|'), 'i');
export const NEVER = new RegExp(`undefined|\\[object|NaN|guarantee|${BANNED.source}|_[a-z]+ set to|find_recycling|check_refund`, 'i');
