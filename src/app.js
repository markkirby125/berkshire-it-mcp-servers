// Routes /mcp/<server> requests to the official MCP library, which answers both
// 2025 and 2026 versions of the standard. Anything else goes back to the website.
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import { InputError, normaliseArguments } from './validate.js';
import { renderAnswer } from './answer.js';
import { SITE } from './business.js';

const MAX_BYTES = 16 * 1024;
const MAX_MESSAGES = 10;
const READ_TIMEOUT = 10_000;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, mcp-method, mcp-name, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version, retry-after',
  'access-control-max-age': '86400',
};

// The library's own messages are dropped: they could repeat what a caller sent.
const silent = { debug() {}, info() {}, warn() {}, error() {}, log() {} };

const problem = (status, code, message, headers = {}) => new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code, message } }), {
  status, headers: { ...CORS, 'content-type': 'application/json', ...headers },
});

function buildServer(def) {
  const server = new McpServer(
    { name: def.slug, title: def.title, version: def.version, description: def.description, websiteUrl: `${SITE}/tools/${def.slug}/` },
    { instructions: def.instructions, capabilities: { tools: { listChanged: false } } },
  );
  for (const tool of def.tools) {
    server.registerTool(tool.name, {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.schema,
      annotations: { title: tool.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args) => {
      try {
        return { content: [{ type: 'text', text: renderAnswer(tool.run(args)) }] };
      } catch (error) {
        const text = error instanceof InputError ? error.message : 'Sorry, something went wrong working that out. Please try again.';
        return { content: [{ type: 'text', text }], isError: true };
      }
    });
  }
  return server;
}

class TooSlow extends Error {}

// Stops reading as soon as the limit is passed, whatever the length header says.
async function readBody(request, timeout) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new TooSlow()), timeout); });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), late]);
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function withinLimit(env, key, count) {
  if (!env?.RATE_LIMITER) return true;
  try {
    for (let i = 0; i < count; i++) if (!(await env.RATE_LIMITER.limit({ key })).success) return false;
    return true;
  } catch {
    return true; // Better to answer than to fail someone in the middle of a scam.
  }
}

function tidyMessage(def, message) {
  if (message.method !== 'tools/call' || typeof message.params?.arguments !== 'object') return message;
  const tidy = def.tools.find((tool) => tool.name === message.params.name)?.tidy;
  return { ...message, params: { ...message.params, arguments: normaliseArguments(message.params.arguments, tidy) } };
}

export function createApp(defs, { passThrough = (request) => fetch(request), readTimeout = READ_TIMEOUT } = {}) {
  const routes = new Map(defs.map((def) => [`/mcp/${def.slug}`, {
    def,
    handler: createMcpHandler(() => buildServer(def), { logger: silent, onerror() {}, responseMode: 'json' }),
  }]));

  return {
    async fetch(request, env) {
      const path = new URL(request.url).pathname.replace(/(?<=[^/])\/$/, '');
      const route = routes.get(path);
      if (!route) return passThrough(request);

      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method !== 'POST') {
        return new Response(`${route.def.title} is a free tool for AI assistants. Add this address to an AI assistant that supports MCP: ${SITE}${path}\n`, {
          status: 405, headers: { ...CORS, allow: 'POST, OPTIONS', 'content-type': 'text/plain; charset=utf-8' },
        });
      }

      let text;
      try { text = await readBody(request, readTimeout); } catch (error) {
        return error instanceof TooSlow ? problem(408, -32000, 'The request took too long to arrive.') : problem(400, -32700, 'The request could not be read.');
      }
      if (text === null) return problem(413, -32600, 'That request is too big. The limit is 16 KB.');

      let body;
      try { body = JSON.parse(text); } catch { return problem(400, -32700, 'The request is not valid JSON.'); }
      const messages = Array.isArray(body) ? body : [body];
      if (messages.length === 0 || messages.some((m) => m === null || typeof m !== 'object' || Array.isArray(m))) return problem(400, -32600, 'The request is not a valid MCP message.');
      if (messages.length > MAX_MESSAGES) return problem(400, -32600, `Send at most ${MAX_MESSAGES} messages at once.`);

      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      if (!(await withinLimit(env, ip, messages.length))) {
        return problem(429, -32000, 'Too many requests. Please wait a minute and try again.', { 'retry-after': '60' });
      }

      // The tools never change, so there is nothing to listen for.
      if (!Array.isArray(body) && body.method === 'subscriptions/listen') {
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id ?? null, error: { code: -32601, message: 'Method not found' } }), { status: 404, headers: { ...CORS, 'content-type': 'application/json' } });
      }

      const headers = new Headers(request.headers);
      headers.delete('content-length');
      const tidy = messages.map((m) => tidyMessage(route.def, m));
      const response = await route.handler.fetch(new Request(request.url, { method: 'POST', headers }), { parsedBody: Array.isArray(body) ? tidy : tidy[0] });
      const out = new Response(response.body, response);
      for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
      return out;
    },
  };
}
