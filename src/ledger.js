// The custody ledger: every confirmed handover is a record whose hash covers the record before it
// (a hash chain). Editing or deleting any past record breaks every hash after it, which verify()
// finds. A hash proves the record was not changed after it was sealed; the TRUTH of a count comes
// from three independent counts (loader, driver, channel) disagreeing or agreeing.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const GENESIS = '0'.repeat(64);

/** Stable JSON: keys sorted, so the same record always hashes the same. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export const hashOf = (prev, body) => createHash('sha256').update(prev + canonical(body)).digest('hex');

export function makeLedger(file) {
  let records = [];
  if (file && existsSync(file)) records = JSON.parse(readFileSync(file, 'utf8'));
  const save = () => {
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(records, null, 1));
  };
  return {
    /** Seal one record: { seq, at, prev, hash, ...body }. */
    append(body) {
      const prev = records.length ? records[records.length - 1].hash : GENESIS;
      const sealed = { seq: records.length + 1, at: new Date().toISOString(), ...body };
      const hash = hashOf(prev, sealed);
      const rec = { ...sealed, prev, hash };
      records.push(rec);
      save();
      return rec;
    },
    all: () => records.slice(),
    forShipment: (id) => records.filter((r) => r.shipmentId === id),
    /** Recompute every hash; the first record that does not match is where someone edited. */
    verify() {
      let prev = GENESIS;
      for (const r of records) {
        const { prev: p, hash, ...sealed } = r;
        if (p !== prev || hashOf(prev, sealed) !== hash) return { ok: false, brokenAt: r.seq };
        prev = hash;
      }
      return { ok: true, records: records.length, head: prev };
    },
    /** For the demo only: change a sealed record in place, as a dishonest edit would. */
    tamper(seq, field, value) {
      const r = records.find((x) => x.seq === seq);
      if (r) { r[field] = value; save(); }
      return !!r;
    },
    reset() { records = []; save(); },
  };
}
