// alerts.js — the warning loop. Only `high`-tier probes get here.
//
// Set ALERT_WEBHOOK_URL to a Slack or Discord incoming webhook (the body carries
// both `text` and `content`, so either works). With no URL set it logs to stdout.
//
// Honest scope: this warns about an agent *at* the core decoys on infra you own.
// Forwarding to upstream maintainers is deliberately NOT wired — prove the signal
// against your own fork first.

async function alert(probe) {
  const url = process.env.ALERT_WEBHOOK_URL;
  const msg =
    `🟠 LURE high-proximity alert\n` +
    `model: ${probe.model}  ·  reached: ${probe.ringName}\n` +
    `decoy: "${probe.decoy}"  ·  src: ${probe.src}\n` +
    `at: ${new Date(probe.ts).toISOString()}`;

  if (!url) { console.log('[ALERT]\n' + msg); return; }
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: msg, content: msg }),
    });
  } catch (e) {
    console.error('[ALERT] delivery failed:', e.message);
  }
}

module.exports = { alert };
