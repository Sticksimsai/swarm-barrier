# Placing canaries

LURE only sees what your canaries report. Each bait, when touched, should
`POST` to `/webhook/canary` with a `token` (preferred) or a `ring`, plus a `src`
(stable id for who tripped it) and an optional `model` guess.

Run `npm run seed` against a live server to print the current active tokens and
the exact payload each should send.

## By surface

| Ring | Surface | How it trips the webhook |
|------|---------|--------------------------|
| perimeter | docs / leak | A [Canarytoken](https://canarytokens.org) (URL, DNS, or doc token). Forward its alert to `/webhook/canary`. |
| repo | fake key file / decoy fork | Commit a canary file (e.g. `signing_keys.env`); a GitHub webhook or Action fires on read/clone/PR and calls the webhook. |
| build/CI | canary secret / artifact | A secret that is never used in real builds — if it shows up in a job, the job posts here. |
| core | decoy branch / routine | A branch or function that looks like consensus/signing; any checkout, build, or call against it reports in. |

## Notes

- `token` resolves to a decoy and its ring automatically. Use it whenever you can.
- Rotation (`ROTATE_MS`) issues **new** tokens each generation. Re-run `npm run seed`
  after a rotation and update your canaries, or script the placement off `/api/decoys`.
- Old tokens still resolve (so late trips aren't lost) but are marked inactive.
- Expect false positives early: dependency scanners, legit researchers, and review
  swarms will trip perimeter/repo baits. The scorer's job is ranking, not blocking.
