# PitStop QA report

Date: 2026-12-25
Environment: local production preview `http://localhost:4174`, Convex dev `merry-ostrich-118`
Build: production `dist/assets/index-BZxnm_MX.js`

## Commands

| Command | Result |
|---|---|
| `npm run typecheck` | pass |
| `npx tsc -p convex --pretty false --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 38 passed |
| `npx playwright test` | 12 passed |
| `npm run build` | pass |
| `npm run test:preview` | 9 passed |
| Production preview `/` | dashboard loads, `LOCAL FALLBACK`, zero console/page errors |
| Production preview `/dev/handoff` | dashboard, not harness |
| Thursday Rescue take-wheel | `$198`, `$112` savings, `36.1%` |
| Reject fee | `$310`, `FALLBACK_SINGLE`, `$0` savings |
| Strict CFO / Friday Flexible / Auto-Pass | `$50` pause, `$142` Northstar, `$198` with 0 pauses |
| Responsive `1440×900` and `390×844` | no horizontal overflow |

## Convex public demo

`convex-test` covers scheduled demo dispatch, Paperline isolation, `$198` / `$310` / Friday `$142` / `$150` auto-pass, lease collision, and lease expiry.

The currently selected Convex deployment still returns `Could not find public function for 'demo:health'`. Until those functions are synced with `npx convex dev` or `npx convex dev --once`, the dashboard labels itself `LOCAL FALLBACK`.

`missions:liveReadiness` currently reports `gatePassed: false`, `liveEnabled: false`, `unlocked: false`.

## Live gate

No paid session was started in this pass. Historical failed run remains failed. Seven live checks stay BLOCKED pending a manual Start click after key rotation.

| Check | Result |
|---|---|
| Intervention | BLOCKED |
| Watch-only | BLOCKED |
| Exclusive control | BLOCKED |
| Human input | BLOCKED |
| Continuation | BLOCKED |
| Review | BLOCKED |
| Cleanup | BLOCKED |

## Residual limitation

Anchor documentation says revoking a live-view token blocks new connections. An already-open viewer stays until the iframe unmounts or the session ends. PitStop unmounts stale iframes on handback and lease change.

Live three-agent execution is implemented behind `PITSTOP_LIVE_ENABLED`, the smoke gate, invitation, capacity limits, and a manual confirm. It has not been live-verified.

The `/dev/handoff` harness is local-development only. Production builds serve the dashboard on that path.
