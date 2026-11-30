# Saboot

**Every shipment has a story. Now it has proof.**

Saboot is a voice-first evidence engine for B2B shipments in India. A truck driver or loading supervisor says what happened at a handover, in Hindi, Hinglish or English. Saboot asks the follow-up a dispute will need, reads every number back as a word and as digits (because 38 and 48 sound alike in Hindi), and seals one tamper-evident record tied to the invoice and the e-way bill. When a GRN comes back short, it shows where the loss happened (loading, on the road, or at the dock) and builds the claim pack.

Theme: Livelihoods and small business. Team threearrow.

## Run it (one command, no API keys)

```bash
docker compose up --build
```

Open http://localhost:3000 in Chrome or Edge (the browser's speech recognition is used for voice input). No keys, no install for the worker, no login.

Without Docker: `node server.js` (Node 20+, no dependencies).

## The core flow (try it)

1. Pick shipment `SHP-1001` (48 cartons) and the stage **Dock (delivery)**.
2. Tap the mic and say: **"48 mein se 46 liye, do MRP ki wajah se reject"** (or type it in the box).
3. Saboot replies in Hindi with the follow-up a dispute needs and reads the count back.
4. Say **"haan"**: the record is sealed into a SHA-256 hash chain.
5. On the owner screen, import a GRN (for example `SHP-1001`, `44`) and open the **Claim pack**.
6. Press **Simulate an edit of record 1**: the ledger reports exactly where the record was changed.

## How it works

- `src/parse.js`: rules-based parser for Hindi number words 1 to 100 (Devanagari and Latin, including the irregular 40 to 99), English number words and digits; box, damage, short and seal states; "haan" and "nahi".
- `src/ledger.js`: append-only hash chain; each record's hash covers the previous one; `verify()` finds the first edited record.
- `src/liability.js`: splits a loss between warehouse, transporter and channel from the loaded, delivered and GRN counts.
- `server.js`: zero-dependency Node HTTP server and JSON API. `public/`: the voice UI (Web Speech API for input, speech synthesis for replies) and the owner screen.

## Tests

```bash
node --test test/
```

## Prototype limits

- No login: this is a hackathon prototype. Production needs authentication, with the role taken from the session.
- The record is always built on the server from the transcript; the client cannot send its own counts.
- "Simulate an edit" and "Reset" are demo-only and work only with `SABOOT_DEMO=1` (set in docker-compose.yml for the demo).

## Data

All shipments are synthetic. No real company data is used.
