// scorer.js — turn a raw canary hit into a scored probe.
//
// This is the one piece that needs your judgement: it decides, from *which*
// decoy got touched, how close the agent got (ring) and how loud to be (tier).
// The default is a straight decoy -> ring lookup; `escalate` lets a source that
// has already been seen deeper count as higher-signal than a first touch.

const { resolve, RING_NAMES, RING_TIER } = require('./decoys');

// hit: { token?, ring?, label?, surface?, src?, model?, ts? }
// seen: optional { deepest } record for this src so far (from the store)
function score(hit, seen) {
  const decoy = hit.token ? resolve(hit.token) : null;
  let ring = decoy ? decoy.ring : (hit.ring ?? 0);

  // Escalation: a source that previously reached a deeper ring is treated as at
  // least that deep — probing outward again is still an active adversary.
  if (seen && seen.deepest > ring) ring = seen.deepest;

  return {
    ts: hit.ts || Date.now(),
    src: String(hit.src || 'unknown').slice(0, 64),
    model: String(hit.model || 'unknown').slice(0, 40),
    ring,
    ringName: RING_NAMES[ring],
    tier: RING_TIER[ring],
    decoy: decoy ? decoy.label : (hit.label || 'unknown decoy'),
    surface: decoy ? decoy.surface : (hit.surface || 'unknown'),
    gen: decoy ? decoy.gen : null,
  };
}

module.exports = { score };
