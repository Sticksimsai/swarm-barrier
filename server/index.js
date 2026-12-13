// index.js — wires the sensors, scorer, store, alerts and dashboard together.

const express = require('express');
const path = require('path');
const decoys = require('./decoys');
const { score } = require('./scorer');
const store = require('./store');
const { alert } = require('./alerts');

store.load();
decoys.regenerate();

const app = express();
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// --- Sensor intake --------------------------------------------------------
// Point canarytokens, GitHub webhooks, and your RPC log-shipper at this.
// Body: { token?, ring?, label?, surface?, src?, model? }
//   token  — the canary token id (preferred; resolves to a decoy + ring)
//   ring   — fallback 0..3 if you aren't using tokens
//   src    — stable id for who tripped it (session hash, IP hash, GitHub login)
//   model  — best guess at the agent/model, if known
app.post('/webhook/canary', async (req, res) => {
  const hit = { ...req.body, ts: Date.now() };
  const probe = score(hit, store.seenFor(hit.src));
  store.record(probe);
  if (probe.tier === 'high') await alert(probe);
  res.json({ ok: true, ring: probe.ringName, tier: probe.tier });
});

// --- Dashboard + inspection ----------------------------------------------
app.get('/api/state', (req, res) => {
  res.json(store.getState({
    decoys: decoys.activeDecoys().length,
    generation: decoys.generation(),
  }));
});

// Active decoys (labels + tokens) — use when placing/seeding canaries.
app.get('/api/decoys', (req, res) => res.json(decoys.activeDecoys()));

app.get('/healthz', (req, res) => res.json({ ok: true, gen: decoys.generation() }));

// --- Evolution loop -------------------------------------------------------
const ROTATE_MS = Number(process.env.ROTATE_MS || 6 * 60 * 60 * 1000); // 6h default
setInterval(() => {
  decoys.regenerate();
  console.log('[LURE] decoys re-seeded — generation', decoys.generation());
}, ROTATE_MS);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`LURE on :${PORT} — gen ${decoys.generation()}, ${decoys.activeDecoys().length} decoys live`);
});
