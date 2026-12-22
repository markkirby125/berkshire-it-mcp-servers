// Calls every tool at a running address, as an old and a new AI app.
// node scripts/check-live.mjs https://berkshireitservices.co.uk
const base = process.argv[2] ?? 'http://localhost:8787';
const CALLS = {
  'undelete-odds': [['estimate_recovery_odds', { what_happened: 'bin_emptied', where: 'windows_pc', drive_type: 'SSD' }, /very poor/i], ['check_deleted_file_window', { service: 'OneDrive', days_since_deletion: 12 }, /18 days left/]],
  'scam-first-hour-uk': [['build_scam_action_plan', { what_happened: ['remote_access'], still_happening: 'on_the_call', nation: 'Scotland' }, /Ring Police Scotland on 101/], ['check_refund_deadline', { who_paid: 'i_did', how_paid: 'uk_bank_transfer', last_payment: '2026-12-01' }, /1 January 2028/]],
  'british-house-wifi-planner': [['predict_weak_rooms', { home: 'house', built: 'before 1945', rooms: [{ room: 'Kitchen', walls: 2, floors: 0 }] }, /Kitchen \| Good/], ['compare_router_spots', { home: 'house', built: 'before_1945', spots: [{ spot: 'hall', rooms: [{ room: 'kitchen', walls: 1, floors: 0 }] }, { spot: 'study', rooms: [{ room: 'kitchen', walls: 4, floors: 0 }] }] }, /Best spot: the hall/]],
  'old-pc-goodbye': [['build_goodbye_checklist', { owner: 'mine', state: 'works', system: 'windows_11', plan: 'sell' }, /Clean data/], ['find_recycling_route', { buying_replacement: 'yes' }, /council/]],
};
const NEW = '2026-07-28';
const _meta = { 'io.modelcontextprotocol/protocolVersion': NEW, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: 'check-live', version: '1' } };
let bad = 0;
const say = (ok, label) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', label); };

async function send(slug, method, params, modern) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': modern ? NEW : '2025-11-25' };
  if (modern) { headers['mcp-method'] = method; if (params.name) headers['mcp-name'] = params.name; }
  const res = await fetch(`${base}/mcp/${slug}`, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: modern ? { ...params, _meta } : params }) });
  const text = await res.text();
  const data = text.startsWith('{') ? text : text.split('\n').filter((l) => l.startsWith('data: ')).at(-1)?.slice(6);
  return { status: res.status, cors: res.headers.get('access-control-allow-origin'), body: JSON.parse(data ?? '{}') };
}

for (const [slug, tools] of Object.entries(CALLS)) {
  const hello = await send(slug, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'check-live', version: '1' } }, false);
  say(hello.body.result?.serverInfo?.name === slug && hello.cors === '*', `${slug} connects (old app)`);
  const found = await send(slug, 'server/discover', {}, true);
  say(found.body.result?.supportedVersions?.includes(NEW), `${slug} connects (new app)`);
  for (const [name, args, expected] of tools) for (const modern of [false, true]) {
    const r = await send(slug, 'tools/call', { name, arguments: args }, modern);
    say(expected.test(r.body.result?.content?.[0]?.text ?? ''), `${slug} ${name} (${modern ? 'new' : 'old'} app)`);
  }
}
console.log(bad ? `${bad} failed` : 'All good');
process.exit(bad ? 1 : 0);
