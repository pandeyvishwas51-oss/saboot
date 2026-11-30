// Saboot browser client: speech in (Web Speech API), speech out (speechSynthesis), no keys.
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (path, body) => (await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {})).json();
let pending = null; // what was understood, waiting for "haan"

function say(text, who = 'bot', cls = '') {
  const d = document.createElement('div');
  d.className = `msg ${who} ${cls}`; d.textContent = text;
  const ts = document.createElement('span'); ts.className = 'ts'; ts.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); d.appendChild(ts);
  $('chat').appendChild(d); $('chat').scrollTop = 1e9;
  if (who === 'bot' && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'hi-IN'; u.rate = 1; speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
}

async function handle(text) {
  if (!text.trim()) { say('Awaaz saaf nahi aayi, ek baar phir boliye. Ya type kijiye.', 'bot', 'alert'); return; }
  say(text, 'me');
  const shipmentId = $('ship').value; const stage = $('stage').value;
  if (pending) {
    const r = await api('/api/confirm', { ...pending, answer: text });
    if (r.sealed) { say(`Record seal ho gaya. #${r.record.seq}, hash ${r.record.hash.slice(0, 12)}...`, 'bot', 'okc'); pending = null; refresh(); }
    else { say(r.retry, 'bot'); if (/dobara/.test(r.retry)) pending = null; }
    return;
  }
  const u = await api('/api/understand', { shipmentId, stage, transcript: text });
  if (!u.readBack) { say(u.followUp || 'Kitne carton? Number boliye.', 'bot', 'alert'); return; }
  if (u.followUp) say(u.followUp, 'bot', 'alert');
  say(`${u.readBack}`, 'bot');
  pending = { shipmentId, stage, role: stage === 'dispatch' ? 'supervisor' : 'driver', transcript: text, parsed: u.parsed };
}

// Speech recognition (Chrome/Edge). Keypad/typing fallback always available.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
$('mic').onclick = () => {
  if (!SR) { say('Is browser mein mic nahi chalta. Neeche type kijiye.', 'bot', 'alert'); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = $('lang').value; rec.interimResults = false; rec.maxAlternatives = 1;
  $('mic').classList.add('on'); $('mic').textContent = 'Listening... tap to stop';
  rec.onresult = (e) => handle(e.results[0][0].transcript);
  rec.onerror = () => say('Awaaz saaf nahi aayi, ek baar phir boliye.', 'bot', 'alert');
  rec.onend = () => { rec = null; $('mic').classList.remove('on'); $('mic').textContent = 'Tap and speak'; };
  rec.start();
};
$('send').onclick = () => { const t = $('typed').value; $('typed').value = ''; handle(t); };
$('typed').onkeydown = (e) => { if (e.key === 'Enter') $('send').onclick(); };

async function refresh() {
  const ships = await api('/api/shipments');
  const sel = $('ship'); const cur = sel.value;
  sel.innerHTML = ships.map((s) => `<option value="${esc(s.id)}">${esc(s.id)} · ${esc(s.invoiced)} cartons · ${esc(s.to)}</option>`).join('');
  if (cur) sel.value = cur;
  $('ships').querySelector('tbody').innerHTML = ships.map((s) => {
    const lines = s.split.lines.map((l) => `<div class="loss"><b>${esc(l.party)}</b><span class="n">${esc(l.boxes)} cartons</span><span class="muted">${esc(l.why)}</span></div>`).join('') || (s.split.missing.length ? `<span class="muted">Waiting for ${esc(s.split.missing.join(', '))}</span>` : '<span class="okc">no loss</span>');
    return `<tr><td>${esc(s.id)}<br><span class="muted">${esc(s.channel)}</span></td><td>${esc(s.invoice)}<br><span class="muted">${esc(s.invoiced)} cartons</span></td><td>${esc(s.dispatched ?? '·')}</td><td>${esc(s.delivered ?? '·')}${s.rejected ? `<br><span class="alert">${esc(s.rejected)} rejected</span>` : ''}</td><td>${esc(s.grn ?? '·')}</td><td>${lines}</td></tr>`;
  }).join('');
  const l = await api('/api/ledger');
  $('verify').textContent = l.verify.ok ? `chain intact · ${l.verify.records} records` : `EDIT DETECTED at record #${l.verify.brokenAt}`;
  $('verify').className = `pill ${l.verify.ok ? 'okc' : 'alert'}`;
  $('ledger').querySelector('tbody').innerHTML = l.records.map((r) => `<tr><td>${esc(r.seq)}</td><td>${esc(r.shipmentId)}</td><td>${esc(r.stage)}</td><td>${esc(r.transcript)}</td><td><code title="${esc(r.hash)}">${esc(r.hash)}</code></td></tr>`).join('') || '<tr class="empty"><td class="empty" colspan="5">No records sealed yet. Speak or type a handover on the driver phone, then say "haan".</td></tr>';
}
$('grnBtn').onclick = async () => { await api('/api/grn', { shipmentId: $('grnShip').value.trim(), received: $('grnQty').value }); refresh(); };
$('tamper').onclick = async () => { await api('/api/tamper', { seq: 1 }); refresh(); };
$('reset').onclick = async () => { await api('/api/reset', {}); pending = null; $('chat').innerHTML = ''; $('claimOut').textContent = ''; refresh(); };
$('claim').onclick = async () => {
  const c = await api(`/api/claim?id=${encodeURIComponent($('ship').value)}`);
  const lines = c.split.lines.map((l) => `- ${l.party}: ${l.boxes} cartons. ${l.why}`).join('\n') || '- no loss found yet';
  $('claimOut').textContent = `CLAIM PACK · ${c.shipment.id} · invoice ${c.shipment.invoice} · e-way bill ${c.shipment.ewb}\nInvoiced ${c.shipment.invoiced}, loaded ${c.counts.dispatched ?? '?'}, delivered ${c.counts.delivered ?? '?'}, GRN ${c.shipment.grn ?? '?'}\nWhere the loss happened:\n${lines}\nEvidence: ${c.records.length} sealed voice records, chain ${c.verify.ok ? 'intact' : 'BROKEN at #' + c.verify.brokenAt}\n${c.records.map((r) => `#${r.seq} ${r.at} ${r.stage} (${r.role}): "${r.transcript}" hash ${r.hash.slice(0, 16)}`).join('\n')}`;
};
say('Namaste. Shipment chuniye, mic dabaiye aur boliye kya hua. Jaise: "48 mein se 46 liye, do MRP ki wajah se reject".', 'bot');
refresh();
