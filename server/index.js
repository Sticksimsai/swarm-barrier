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

// --- Public demo canary ---------------------------------------------------
// Anyone can hit this; it registers a real probe that appears in the live feed.
// Proves the whole pipeline is live without exposing a protective bait.
app.get('/canary/demo', async (req, res) => {
  const src = 'public-' + String(req.headers['x-forwarded-for'] || req.ip || 'anon').split(',')[0].trim();
  const probe = score({ token: 'demo', src, model: 'visitor', ts: Date.now() }, store.seenFor(src));
  store.record(probe);
  res.json({ ok: true, tripped: true, ring: probe.ringName, tier: probe.tier,
    note: 'demo canary tripped — watch the live feed on the dashboard' });
});

// --- Proof: commit-and-reveal --------------------------------------------
// The full list of commit hashes for the current generation (baits stay sealed).
app.get('/api/commitment', (req, res) => res.json(decoys.commitment()));
// The demo canary's preimage, so anyone can recompute its hash and verify it.
app.get('/api/reveal/demo', (req, res) => {
  const r = decoys.revealDemo();
  if (!r) return res.status(404).json({ error: 'no demo canary in current generation' });
  res.json(r);
});

// --- Dashboard + inspection ----------------------------------------------
app.get('/api/state', (req, res) => {
  const c = decoys.commitment();
  res.json(store.getState({
    decoys: decoys.activeDecoys().length,
    generation: decoys.generation(),
    commitment: { gen: c.gen, count: c.count, root: c.root, committedAt: c.committedAt },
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
