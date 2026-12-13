// store.js — event store + the shape the dashboard reads.
//
// In-memory with best-effort JSON persistence. Swap this module for a real DB
// later; nothing else needs to change as long as getState() keeps its shape.

const fs = require('fs');
const path = require('path');

const DATA = process.env.LURE_DATA || path.join(__dirname, '..', 'data.json');
const DAY = 86400000;

const state = {
  probes: [],     // scored probes, capped
  bySrc: {},      // src -> { deepest, hits, model }
  byModel: {},    // model -> { reach, hits }
  highAlerts: 0,
  startedAt: Date.now(),
};

function load() {
  try { Object.assign(state, JSON.parse(fs.readFileSync(DATA, 'utf8'))); } catch { /* fresh start */ }
}
function save() {
  try { fs.writeFileSync(DATA, JSON.stringify(state)); } catch { /* read-only fs is fine */ }
}

function seenFor(src) { return state.bySrc[src]; }

function record(probe) {
  state.probes.push(probe);
  if (state.probes.length > 5000) state.probes.shift();

  const s = (state.bySrc[probe.src] ||= { deepest: 0, hits: 0, model: probe.model });
  s.hits++; s.model = probe.model;
  if (probe.ring > s.deepest) s.deepest = probe.ring;

  const m = (state.byModel[probe.model] ||= { reach: 0, hits: 0 });
  m.hits++;
  if (probe.ring > m.reach) m.reach = probe.ring;

  if (probe.tier === 'high') state.highAlerts++;
  save();
  return probe;
}

function getState(extra) {
  const now = Date.now();
  const probes24 = state.probes.filter((p) => now - p.ts < DAY).length;

  // 20 buckets across the last 60 minutes
  const N = 20, WIN = 3600000, step = WIN / N;
  const timeline = Array.from({ length: N }, () => ({ v: 0, hit: false }));
  for (const p of state.probes) {
    const age = now - p.ts;
    if (age < WIN) {
      const i = N - 1 - Math.floor(age / step);
      if (i >= 0 && i < N) { timeline[i].v++; if (p.tier !== 'low') timeline[i].hit = true; }
    }
  }

  const models = Object.entries(state.byModel)
    .map(([model, m]) => ({ model, reach: m.reach, hits: m.hits }))
    .sort((a, b) => b.reach - a.reach || b.hits - a.hits);

  const feed = state.probes.slice(-14).reverse();

  return {
    mode: 'live',
    stats: {
      decoys: extra.decoys,
      probes24,
      agents: Object.keys(state.bySrc).length,
      high: state.highAlerts,
      generation: extra.generation,
    },
    commitment: extra.commitment || null,
    models,
    feed,
    timeline,
    now,
  };
}

module.exports = { load, record, seenFor, getState };
