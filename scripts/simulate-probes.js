// simulate-probes.js — fire fake canary trips at a running LURE server so you can
// watch the dashboard in LIVE mode. Not for production; just a local demo driver.
//
//   node scripts/simulate-probes.js            # -> http://localhost:3000
//   TARGET=https://lure.onrender.com node scripts/simulate-probes.js

const TARGET = process.env.TARGET || 'http://localhost:3000';
const MODELS = ['Claude Opus', 'Claude Fable/Mythos', 'GPT-6', 'Gemini', 'DeepSeek', 'Grok', 'Other'];
const RING_W = [0.52, 0.80, 0.945, 1];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pickRing = () => { const r = Math.random(); return RING_W.findIndex((t) => r < t); };

async function fire() {
  const body = {
    ring: pickRing(),
    src: pick(MODELS) + '-' + Math.floor(Math.random() * 1e6),
    model: pick(MODELS),
  };
  try {
    const r = await fetch(TARGET + '/webhook/canary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    console.log(`probe ${body.model.padEnd(20)} ring=${j.ring.padEnd(10)} tier=${j.tier}`);
  } catch (e) {
    console.error('could not reach', TARGET, '-', e.message, '(is the server running?)');
  }
}

console.log('firing probes at', TARGET, '— ctrl-C to stop');
setInterval(fire, 1500);
fire();
