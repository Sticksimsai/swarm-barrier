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
//
// PROOF (commit-and-reveal): each decoy carries a secret `nonce`; its public
// `commit` = sha256(nonce | token | ring | label). We publish the *list of
// commits* (hashes only) so anyone can see N decoys exist — without learning
// what they are. To prove a specific decoy was genuine you reveal its preimage
// and anyone recomputes the hash and finds it in the committed list. The real
// baits stay sealed; only the public `demo` canary is revealable on demand.

const crypto = require('crypto');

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
const commitOf = (d) =>
  crypto.createHash('sha256').update(`${d.nonce}|${d.token}|${d.ring}|${d.label}`).digest('hex');

function regenerate() {
  GEN++;
  active = TEMPLATES.map((t) => ({
    token: newToken(), ring: t.ring, surface: t.surface, label: t.make(),
    gen: GEN, createdAt: Date.now(), active: true,
  }));
  // Stable, intentionally-public demo canary: its preimage is revealable so
  // anyone can verify it's in the committed set AND trip it live for proof.
  active.push({
    token: 'demo', ring: 1, surface: 'demo', label: 'public demo canary',
    gen: GEN, createdAt: Date.now(), active: true, demo: true,
  });
  // commit every decoy
  for (const d of active) {
    d.nonce = crypto.randomBytes(16).toString('hex');
    d.commit = commitOf(d);
    registry.set(d.token, d);
  }
  for (const d of registry.values()) if (d.gen < GEN) d.active = false;
  return active;
}

// Public commitment: the list of commit hashes (shuffled so order leaks nothing)
// plus a single root = sha256 of the sorted hashes, as a headline proof value.
function commitment() {
  const hashes = active.map((d) => d.commit);
  const root = crypto.createHash('sha256').update([...hashes].sort().join('')).digest('hex');
  for (let i = hashes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [hashes[i], hashes[j]] = [hashes[j], hashes[i]];
  }
  return { gen: GEN, committedAt: active[0] ? active[0].createdAt : null, count: hashes.length, root, hashes };
}

// Reveal the demo canary's preimage so anyone can recompute its hash and match
// it against the committed list. Real baits are never revealed here.
function revealDemo() {
  const d = registry.get('demo');
  if (!d || !d.active) return null;
  return { token: d.token, ring: d.ring, label: d.label, nonce: d.nonce, commit: d.commit, gen: d.gen };
}

const resolve = (token) => registry.get(token) || null;
const activeDecoys = () => active;
const generation = () => GEN;

module.exports = { RING_NAMES, RING_TIER, regenerate, resolve, activeDecoys, generation, commitment, revealDemo };
