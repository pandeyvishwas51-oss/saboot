// Saboot: every shipment has a story. Now it has proof.
// A zero-dependency Node server: static UI + a small JSON API. No API keys needed.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { parseHandover, parseConfirm, readBack } from './src/parse.js';
import { makeLedger } from './src/ledger.js';
import { splitLiability } from './src/liability.js';

const PORT = Number(process.env.PORT || 3000);
// Demo-only controls (simulate an edit, reset): on only when SABOOT_DEMO=1.
const DEMO = process.env.SABOOT_DEMO === '1';
const STAGES = new Set(['dispatch', 'delivery']);
const ROOT = new URL('.', import.meta.url).pathname;
const ledger = makeLedger(join(ROOT, 'data', 'ledger.json'));

// Seed shipments (synthetic). invoiced = cartons on the invoice.
const shipments = [
  { id: 'SHP-1001', invoice: 'INV/2026/0481', ewb: '391000112233', channel: 'Quick commerce A', to: 'Dark store, Gurugram', invoiced: 48, grn: null },
  { id: 'SHP-1002', invoice: 'INV/2026/0482', ewb: '391000112244', channel: 'Marketplace 1P', to: 'Fulfilment centre, Bhiwandi', invoiced: 120, grn: null },
  { id: 'SHP-1003', invoice: 'INV/2026/0483', ewb: '391000112255', channel: 'Quick commerce B', to: 'Dark store, Pune', invoiced: 36, grn: null },
];
const byId = (id) => shipments.find((s) => s.id === id);

function countsOf(id) {
  const recs = ledger.forShipment(id);
  const last = (stage) => [...recs].reverse().find((r) => r.stage === stage);
  const d = last('dispatch'); const v = last('delivery');
  return {
    dispatched: d ? d.parsed.boxes : null,
    delivered: v ? v.parsed.boxes : null,
    damaged: v ? v.parsed.damaged : 0,
    rejected: v ? v.parsed.short : 0,
  };
}

// The follow-up a dispute needs, in the worker's language.
function followUp(ship, stage, h) {
  if (h.boxes == null) return 'Kitne carton? Ek baar number boliye.';
  if (stage === 'dispatch') {
    return h.boxes === ship.invoiced ? null : `Invoice mein ${ship.invoiced} hain, aapne ${h.boxes} bole. Dobara gin ke boliye.`;
  }
  const gap = ship.invoiced - h.boxes;
  if (gap > 0 || h.damaged || h.short) {
    return `Dono carton aapke paas hain? Receiver se challan par '${h.boxes} received${h.short ? `, ${h.short} reject` : ''}' likhwa ke stamp lagwao, photo bhejo. Receiver se ek line bolwaiye.`;
  }
  return null;
}

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
// 16 KB cap: a larger body is dropped and read as empty.
const readBody = (req) => new Promise((ok) => { let b = ''; let over = false; req.on('data', (c) => { if (over) return; b += c; if (b.length > 16384) { over = true; b = ''; } }); req.on('end', () => { try { ok(over ? {} : JSON.parse(b || '{}')); } catch { ok({}); } }); });
// GPS as { lat, lng } with finite values in range, else null.
const cleanGps = (g) => (g && Number.isFinite(g.lat) && Number.isFinite(g.lng) && Math.abs(g.lat) <= 90 && Math.abs(g.lng) <= 180 ? { lat: g.lat, lng: g.lng } : null);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/api/shipments' && req.method === 'GET') {
      return json(res, 200, shipments.map((s) => ({ ...s, ...countsOf(s.id), split: splitLiability({ invoiced: s.invoiced, ...countsOf(s.id), received: s.grn, damagedInTransit: countsOf(s.id).damaged }) })));
    }
    // Step 1: understand what was said, and say it back (nothing is sealed yet).
    if (p === '/api/understand' && req.method === 'POST') {
      const { shipmentId, stage, transcript } = await readBody(req);
      const ship = byId(shipmentId);
      if (!ship) return json(res, 404, { error: 'unknown shipment' });
      const h = parseHandover(transcript);
      return json(res, 200, { parsed: h, readBack: h.boxes == null ? null : readBack(h), followUp: followUp(ship, stage, h), match: stage === 'dispatch' ? h.boxes === ship.invoiced : h.boxes === ship.invoiced && !h.damaged && !h.short });
    }
    // Step 2: on "haan", seal the record into the hash chain.
    if (p === '/api/confirm' && req.method === 'POST') {
      const { shipmentId, stage, transcript, answer, gps } = await readBody(req);
      const ship = byId(shipmentId);
      if (!ship) return json(res, 404, { error: 'unknown shipment' });
      if (!STAGES.has(stage)) return json(res, 400, { error: 'stage must be dispatch or delivery' });
      // the record is built from the transcript on the server, never from client-sent parsed values
      const parsed = parseHandover(String(transcript || '').slice(0, 500));
      const role = stage === 'dispatch' ? 'supervisor' : 'driver';
      const yes = parseConfirm(answer);
      if (yes !== true) return json(res, 200, { sealed: false, retry: yes === false ? 'Theek hai, dobara boliye.' : 'Haan ya nahi boliye.' });
      const rec = ledger.append({ shipmentId, invoice: ship.invoice, ewb: ship.ewb, stage, role, transcript: String(transcript || '').slice(0, 500), parsed, gps: cleanGps(gps) });
      return json(res, 200, { sealed: true, record: rec });
    }
    if (p === '/api/grn' && req.method === 'POST') {
      const { shipmentId, received } = await readBody(req);
      const ship = byId(shipmentId);
      if (!ship) return json(res, 404, { error: 'unknown shipment' });
      ship.grn = Number(received);
      return json(res, 200, { ok: true });
    }
    if (p === '/api/ledger') return json(res, 200, { records: ledger.all(), verify: ledger.verify() });
    if (p === '/api/tamper' && req.method === 'POST') {
      if (!DEMO) return json(res, 403, { error: 'demo controls are off (set SABOOT_DEMO=1)' }); const { seq } = await readBody(req); ledger.tamper(Number(seq), 'transcript', 'EDITED LATER'); return json(res, 200, ledger.verify()); }
    if (p === '/api/reset' && req.method === 'POST') {
      if (!DEMO) return json(res, 403, { error: 'demo controls are off (set SABOOT_DEMO=1)' }); ledger.reset(); shipments.forEach((s) => { s.grn = null; }); return json(res, 200, { ok: true }); }
    if (p === '/api/claim') {
      const ship = byId(url.searchParams.get('id'));
      if (!ship) return json(res, 404, { error: 'unknown shipment' });
      const c = countsOf(ship.id);
      return json(res, 200, { shipment: ship, counts: c, split: splitLiability({ invoiced: ship.invoiced, ...c, received: ship.grn, damagedInTransit: c.damaged }), records: ledger.forShipment(ship.id), verify: ledger.verify() });
    }
    // static
    const file = join(ROOT, 'public', p === '/' ? 'index.html' : p.replace(/^\/+/, ''));
    if (file.startsWith(join(ROOT, 'public')) && existsSync(file)) {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      return res.end(readFileSync(file));
    }
    json(res, 404, { error: 'not found' });
  } catch (err) {
    json(res, 500, { error: String(err?.message || err) });
  }
}).listen(PORT, () => console.log(`Saboot running on http://localhost:${PORT}`));
