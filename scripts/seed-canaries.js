// seed-canaries.js — pull the current active decoys from a running server and
// print where to place each canary + the webhook each should call when touched.
//
//   node scripts/seed-canaries.js            # -> http://localhost:3000
//
// This prints a checklist; it does NOT place anything for you. How each surface
// trips the webhook:
//   docs/leak  — a Canarytoken (canarytokens.org) whose alert you forward here
//   repo       — a committed canary file + a GitHub webhook / Action on read/clone
//   ci         — a canary secret that, if used, calls the webhook
//   rpc        — a reverse proxy in front of a honeypot RPC that logs callers here

const TARGET = process.env.TARGET || 'http://localhost:3000';

(async () => {
  let decoys;
  try {
    decoys = await (await fetch(TARGET + '/api/decoys')).json();
  } catch (e) {
    console.error('could not reach', TARGET, '- start the server first (npm start).');
    process.exit(1);
  }
  console.log(`\nActive decoys to place (webhook: ${TARGET}/webhook/canary)\n`);
  const byRing = { 0: 'perimeter', 1: 'repo', 2: 'build/CI', 3: 'core' };
  for (const d of decoys) {
    console.log(`  [${byRing[d.ring].padEnd(9)}] ${d.label}`);
    console.log(`      token: ${d.token}   surface: ${d.surface}`);
    console.log(`      on trip -> POST ${TARGET}/webhook/canary  {"token":"${d.token}","src":"<who>","model":"<guess>"}\n`);
  }
})();
