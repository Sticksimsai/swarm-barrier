# ₿ LURE — adaptive decoy layer

A tripwire for AI agents probing protected code. LURE seeds **canaries** across
the places an agent looks — docs mirrors, the repo, CI, a honeypot RPC — scores
each touch by **how close to the real thing** it got, re-seeds its baits so they
can't be fingerprinted, and **pages a human only when something reaches the core**.

It detects *interest*, not *capability*. It's a smoke alarm, not armour: it buys
early warning and tells you who's circling, it does not harden the real code.

Built in the spirit of watching agent "swarms" (e.g. the shrincs.review review
swarm) approach sensitive cryptography — but pointed at **infra you own**.

![dashboard](public/index.html)

## How it works

Three loops stacked:

1. **Sensors** — canaries at four proximity rings. Each trip `POST`s to
   `/webhook/canary`. → [`canaries/README.md`](canaries/README.md)
2. **Evolution** — `decoys.js` regenerates the bait set every `ROTATE_MS`, so a
   bait an attacker learns this week is gone next week. Old tokens still resolve.
3. **Warning** — `scorer.js` maps a hit to a ring/tier; `store.js` tracks deepest
   reach per source and model; `alerts.js` fires on **high** tier only.

Proximity rings: `0 perimeter → 1 repo → 2 build/CI → 3 core`.
Tiers: `low · low · med · high`.

## Run it

```bash
npm install
npm start                      # http://localhost:3000
# in another shell:
npm run simulate               # fire fake probes; watch the dashboard go LIVE
```

The dashboard (`public/index.html`) polls `/api/state`. With no server it falls
back to a clearly-labelled **simulated demo** — so the same file works live and
as a static preview.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/webhook/canary` | Sensor intake: `{ token? , ring? , src? , model? }` |
| `GET`  | `/api/state` | Dashboard payload (stats, models, feed, timeline) |
| `GET`  | `/api/decoys` | Current active decoys + tokens (for seeding) |
| `GET`  | `/healthz` | Liveness |

## Config

| Env | Default | Meaning |
|-----|---------|---------|
| `PORT` | `3000` | HTTP port |
| `ROTATE_MS` | `21600000` (6h) | How often decoys re-seed |
| `ALERT_WEBHOOK_URL` | — | Slack/Discord webhook for high-tier alerts; logs to stdout if unset |
| `LURE_DATA` | `./data.json` | Event persistence path |

## Deploy (Render)

`render.yaml` is included. Push, create a Blueprint, set `ALERT_WEBHOOK_URL` in
the dashboard. Free plan is fine for a tripwire.

## Roadmap

- [ ] Real Canarytoken placement scripts (auto-register tokens off `/api/decoys`)
- [ ] GitHub App: fire the webhook on clone/read/PR against decoy files
- [ ] RPC honeypot proxy that ships caller fingerprints
- [ ] Smarter scorer: rank adversarial vs. routine (scanners, review swarms)
- [ ] Only after signal is proven: an opt-in forward to upstream maintainers

## Status & honesty

- No backend data here is real until you place canaries — the demo feed says so.
- Expect false positives early; the scorer ranks, it does not block.
- Baits trip on *touch*; a determined human will smell a plant, an agent often won't.

MIT.
