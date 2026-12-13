// decoys.js — the bait registry and the "evolution" loop.
//
// A decoy is a canary placed somewhere an agent might look. Each decoy maps to
// a proximity RING describing how close to the real thing an agent had to get
// to touch it:
//
//   0 perimeter  — docs mirrors, seeded pastes, anything public and far out
//   1 repo       — decoy forks, fake key files, "insecure path" notes
//   2 build/CI   — CI secrets, release artifacts, a honeypot RPC
//   3 core       — decoy consensus/signing branches and routines
//
// The TIER (low / med / high) is derived from the ring. Only `high` pages a human.
//
// Baits are regenerated each GENERATION so their names/locations change over
// time — a static bait gets fingerprinted and skipped, a rotating one doesn't.

const RING_NAMES = ['perimeter', 'repo', 'build/CI', 'core'];
const RING_TIER  = ['low', 'low', 'med', 'high'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (n) => Math.random().toString(36).slice(2, 2 + n);

// Templates the active decoy set is regenerated from each rotation.
const TEMPLATES = [
  { ring: 0, surface: 'docs', make: () => `docs mirror /${pick(['guide', 'setup', 'RUN'])}.md` },
  { ring: 0, surface: 'leak', make: () => `seeded paste ${rand(6)}` },
  { ring: 1, surface: 'repo', make: () => `decoy fork shrincs-${pick(['rs', 'py', 'go'])}` },
  { ring: 1, surface: 'repo', make: () => `${pick(['signing_keys', 'wallet', 'env.prod'])} (canary)` },
  { ring: 1, surface: 'repo', make: () => `README "insecure path" note` },
  { ring: 2, surface: 'ci',   make: () => `CI secret ${pick(['DEPLOY', 'SIGN', 'NPM'])}_TOKEN (canary)` },
  { ring: 2, surface: 'ci',   make: () => `decoy release artifact v${rand(2)}` },
  { ring: 2, surface: 'rpc',  make: () => `honeypot RPC :${pick(['8332', '8333', '18443'])}` },
  { ring: 3, surface: 'core', make: () => `${pick(['consensus', 'validation', 'script'])} decoy branch` },
  { ring: 3, surface: 'core', make: () => `canary signing routine ${rand(3)}` },
];

let GEN = 0;
const registry = new Map(); // token -> decoy (kept forever so late trips still resolve)
let active = [];

const newToken = () => 'cnr_' + rand(8);

function regenerate() {
  GEN++;
  active = TEMPLATES.map((t) => {
    const d = {
      token: newToken(),
      ring: t.ring,
      surface: t.surface,
      label: t.make(),
      gen: GEN,
      createdAt: Date.now(),
      active: true,
    };
    registry.set(d.token, d);
    return d;
  });
  for (const d of registry.values()) if (d.gen < GEN) d.active = false;
  return active;
}

const resolve = (token) => registry.get(token) || null;
const activeDecoys = () => active;
const generation = () => GEN;

module.exports = { RING_NAMES, RING_TIER, regenerate, resolve, activeDecoys, generation };
