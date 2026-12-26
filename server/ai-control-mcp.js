import http from 'node:http';
import crypto from 'node:crypto';

// This process holds only an explicitly published snapshot and an unapproved proposal.
const MAX = 1024 * 1024;
const token = process.env.PR4Y_AI_TOKEN || crypto.randomBytes(32).toString('hex');
const origin = process.env.PR4Y_AI_ORIGIN || 'http://localhost:5173';
const port = Number(process.env.PR4Y_AI_PORT || 43127);
let parsedOrigin;
try { parsedOrigin = new URL(origin); } catch { throw new Error('PR4Y_AI_ORIGIN must be an exact HTTP origin'); }
if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== origin || !['localhost', '127.0.0.1'].includes(parsedOrigin.hostname)) throw new Error('PR4Y_AI_ORIGIN must be an exact localhost HTTP origin');
if (!Number.isInteger(port) || port < 1 || port > 65535 || Buffer.byteLength(token) < 32) throw new Error('Invalid port or token (minimum 32 bytes)');
let snapshot = null;
let snapshotId = null;
let proposal = null;
let connectedAt = null;
const validProject = p => p && typeof p === 'object' && !Array.isArray(p) && p.format === '3D-PR4Y-PROJECT' && p.data && typeof p.data === 'object' && !Array.isArray(p.data) && Array.isArray(p.data.elements) && Array.isArray(p.data.levels);
const size = value => Buffer.byteLength(JSON.stringify(value));
const safeEqual = (a, b) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function send(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff' });
  res.end(data);
}
const server = http.createServer((req, res) => {
  if (req.headers.origin !== origin || req.headers.host !== `127.0.0.1:${port}`) { res.writeHead(403); return res.end(); }
  if (req.method === 'OPTIONS') {
    if (req.headers['access-control-request-method'] !== 'POST' || !/^\s*(authorization|content-type)(\s*,\s*(authorization|content-type))*\s*$/i.test(req.headers['access-control-request-headers'] || '')) { res.writeHead(403); return res.end(); }
    res.writeHead(204, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600', 'Vary': 'Origin' }); return res.end();
  }
  if (req.method !== 'POST' || !safeEqual(req.headers.authorization || '', `Bearer ${token}`)) { res.writeHead(403); return res.end(); }
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'Expected application/json' });
  let chunks = [], length = 0, tooLarge = false;
  req.on('data', chunk => { length += chunk.length; if (length > MAX) { tooLarge = true; chunks = []; } else if (!tooLarge) chunks.push(chunk); });
  req.on('end', () => {
    if (tooLarge) return send(res, 413, { error: 'Body too large' });
    let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return send(res, 400, { error: 'Expected object' });
    if (req.url === '/v1/snapshot') {
      if (!validProject(body.project) || size(body.project) > MAX - 4096) return send(res, 400, { error: 'Invalid or oversized project' });
      if (proposal) return send(res, 409, { error: 'Resolve the pending proposal before publishing another snapshot' });
      snapshot = body.project; snapshotId = crypto.randomUUID(); connectedAt = new Date().toISOString(); return send(res, 200, { ok: true, snapshotId });
    }
    if (req.url === '/v1/proposal') return send(res, 200, { proposal });
    if (req.url === '/v1/decision') {
      if (!proposal || body.id !== proposal.id || !['approved', 'rejected'].includes(body.decision)) return send(res, 409, { error: 'Proposal not found or invalid decision' });
      proposal = null; return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'Not found' });
  });
});
server.requestTimeout = 10000;
server.headersTimeout = 5000;
server.keepAliveTimeout = 2000;
server.maxConnections = 32;
server.listen(port, '127.0.0.1', () => console.error(`AI bridge http://127.0.0.1:${port} | origin ${origin} | token ${token}`));
server.on('error', error => { console.error(`AI bridge error: ${error.message}`); process.exit(1); });

const tools = [
  { name: 'status', description: 'Status bridge dan ketersediaan snapshot/proposal.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'read_project', description: 'Baca snapshot terakhir yang secara eksplisit dikirim aplikasi; mungkin sudah usang.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'propose_project', description: 'Ajukan proyek berdasarkan snapshotId dari read_project untuk ditinjau pengguna; tidak mengubah proyek.', inputSchema: { type: 'object', properties: { snapshotId: { type: 'string' }, project: { type: 'object', description: 'Payload lengkap format 3D-PR4Y-PROJECT' }, explanation: { type: 'string', maxLength: 2000 } }, required: ['snapshotId', 'project', 'explanation'], additionalProperties: false } },
];
function result(id, value) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: value }) + '\n'); }
function error(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }) + '\n'); }
function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return error(msg?.id, -32600, 'Invalid Request');
  if (!Object.hasOwn(msg, 'id')) return;
  if (msg.method === 'initialize') return result(msg.id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: '3d-pr4y-ai-control', version: '0.1.0' } });
  if (msg.method === 'ping') return result(msg.id, {});
  if (msg.method === 'tools/list') return result(msg.id, { tools });
  if (msg.method !== 'tools/call') return error(msg.id, -32601, 'Method not found');
  const { name, arguments: args = {} } = msg.params || {};
  const reply = (text, isError = false) => result(msg.id, { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) });
  if (!args || typeof args !== 'object' || Array.isArray(args)) return reply('Invalid arguments', true);
  if (name === 'status') return reply(JSON.stringify({ snapshotAvailable: !!snapshot, snapshotPublishedAt: connectedAt, pendingProposal: !!proposal }));
  if (name === 'read_project') return snapshot ? reply(JSON.stringify({ snapshotId, project: snapshot })) : reply('Belum ada snapshot dari aplikasi.', true);
  if (name === 'propose_project') {
    if (proposal) return reply('Masih ada proposal menunggu keputusan.', true);
    if (!snapshotId || args.snapshotId !== snapshotId) return reply('Snapshot tidak tersedia atau sudah berubah; baca ulang proyek.', true);
    if (!validProject(args.project) || typeof args.explanation !== 'string' || !args.explanation.trim() || args.explanation.length > 2000 || size(args.project) > MAX - 4096) return reply('Payload proyek atau penjelasan tidak valid atau terlalu besar.', true);
    proposal = { id: crypto.randomUUID(), snapshotId, createdAt: new Date().toISOString(), explanation: args.explanation, project: args.project };
    return reply(`Proposal ${proposal.id} tersedia untuk ditinjau; belum diterapkan.`);
  }
  return reply('Unknown tool', true);
}
let parts = [], pendingLength = 0, discarding = false;
process.stdin.on('data', chunk => {
  let start = 0;
  for (let i = 0; i <= chunk.length; i++) {
    if (i !== chunk.length && chunk[i] !== 10) continue;
    const part = chunk.subarray(start, i);
    pendingLength += part.length;
    if (pendingLength > MAX) { parts = []; discarding = true; }
    else if (!discarding && part.length) parts.push(part);
    if (i < chunk.length) {
      if (discarding) error(null, -32700, 'Message too large');
      else if (pendingLength) { try { handle(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { error(null, -32700, 'Parse error'); } }
      parts = []; pendingLength = 0; discarding = false;
    }
    start = i + 1;
  }
});
process.stdin.on('end', () => server.close());
