// Who lost the boxes. Four counts of one shipment, each made by a different party:
//   invoiced (what was billed)  ->  dispatched (loader's spoken count at our dock)
//   ->  delivered (driver's spoken count at the consignee dock)  ->  received (the channel's GRN)
// A drop between two counts belongs to whoever held the goods in between:
//   invoiced > dispatched : the WAREHOUSE (billed but never loaded)
//   dispatched > delivered: the TRANSPORTER (lost or damaged in transit; damage counts too)
//   delivered > received  : the CHANNEL (signed for at the dock, short in its GRN) -> a claim
// A missing count is said as missing, never guessed.

const n = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

export function splitLiability({ invoiced, dispatched, delivered, received, damagedInTransit = 0 }) {
  const I = n(invoiced); const D = n(dispatched); const V = n(delivered); const G = n(received);
  const lines = [];
  const gap = (a, b) => (a != null && b != null && a > b ? a - b : 0);
  const wh = gap(I, D);
  const tr = gap(D, V) + (n(damagedInTransit) || 0);
  const ch = gap(V, G);
  if (wh) lines.push({ party: 'warehouse', boxes: wh, why: `invoiced ${I}, loader counted ${D} at dispatch` });
  if (tr) lines.push({ party: 'transporter', boxes: tr, why: `loader counted ${D}, driver counted ${V} at delivery${damagedInTransit ? `, ${damagedInTransit} damaged in transit` : ''}` });
  if (ch) lines.push({ party: 'channel', boxes: ch, why: `driver handed over ${V} (receiver on record), GRN says ${G}` });
  const missing = [['dispatch count', D], ['delivery count', V], ['GRN', G]].filter(([, v]) => v == null).map(([k]) => k);
  const total = I != null && G != null ? Math.max(0, I - G) : null;
  return { lines, missing, totalShort: total, claimable: ch > 0 };
}

/** Days left to file with the channel: windows differ per channel (configurable, not legal advice). */
export const CLAIM_WINDOW_DAYS = { 'Quick commerce A': 7, 'Quick commerce B': 3, 'Marketplace 1P': 15, Default: 7 };

export function claimDeadline(channel, grnAt) {
  const days = CLAIM_WINDOW_DAYS[channel] ?? CLAIM_WINDOW_DAYS.Default;
  const due = new Date(new Date(grnAt).getTime() + days * 86400_000);
  return { days, due: due.toISOString(), daysLeft: Math.ceil((due - Date.now()) / 86400_000) };
}
