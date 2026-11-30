import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHandover, parseConfirm, readBack } from '../src/parse.js';
import { makeLedger } from '../src/ledger.js';
import { splitLiability } from '../src/liability.js';

test('Hinglish dock note: 46 received, 2 rejected', () => {
  const h = parseHandover('48 mein se 46 liye, do MRP ki wajah se reject');
  assert.equal(h.boxes, 48);
});
test('Hindi number words, Devanagari and Latin', () => {
  assert.equal(parseHandover('अड़तालीस डिब्बे').boxes, 48);
  assert.equal(parseHandover('adtalis dabbe, seal theek').boxes, 48);
  assert.equal(parseHandover('adtalis dabbe, seal theek').seal, 'ok');
  assert.equal(parseHandover('46 carton, 2 toote').damaged, 2);
});
test('confirm words', () => {
  assert.equal(parseConfirm('haan'), true);
  assert.equal(parseConfirm('nahi'), false);
  assert.equal(parseConfirm('hmm'), null);
});
test('read-back says the number as word and digits', () => {
  assert.match(readBack({ boxes: 48, damaged: 0, short: 0, seal: 'ok' }), /अड़तालीस \(48\)/);
});
test('hash chain catches an edit', () => {
  const l = makeLedger(null);
  l.append({ shipmentId: 'S', stage: 'dispatch', transcript: '48' });
  l.append({ shipmentId: 'S', stage: 'delivery', transcript: '46' });
  assert.equal(l.verify().ok, true);
  l.tamper(1, 'transcript', '50');
  assert.deepEqual(l.verify(), { ok: false, brokenAt: 1 });
});
test('loss split', () => {
  const s = splitLiability({ invoiced: 48, dispatched: 48, delivered: 46, received: 44 });
  assert.deepEqual(s.lines.map((x) => [x.party, x.boxes]), [['transporter', 2], ['channel', 2]]);
});
