# PitStop

**Live Demo:** https://pitstop-two-gilt.vercel.app  
**Event:** Build Break (`buildbreak.sh`) · Convex + Anchor Browser

AI browser agents scout three suppliers in parallel. Policy rules pause only the exception. A human takes the live browser wheel, then hands the same session back.

## Problem and solution

Print-shop rescue buying usually means either blind automation or a full restart after every human decision. PitStop keeps three supplier sessions moving, pauses only when Paperline express shipping exceeds the workspace limit, and persists a server-verified purchase plan.

Public judges can run a **simulated, Convex-persisted** mission with zero Anchor credits. Paid Anchor Browser runs stay locked until an operator invitation, `PITSTOP_LIVE_ENABLED`, and a passed smoke gate.

## Screenshots

Captured from the public Vercel app (`SIMULATED · PERSISTED IN CONVEX` · `CONVEX REALTIME`).

| Mission launcher | Parallel 3-agent board |
| --- | --- |
| ![PitStop mission launcher](./docs/screenshots/01-launcher.jpg) | ![Three supplier agents running in parallel](./docs/screenshots/02-parallel-board.jpg) |

| `$118` policy alert (`+$18` over `$100` rule) | Take the wheel checkout |
| --- | --- |
| ![Paperline paused at $118 express shipping alert](./docs/screenshots/03-alert-118.jpg) | ![Live takeover inside Paperline checkout](./docs/screenshots/04-takeover.jpg) |

| Optimal `$198` split (`$112` / 36.1% savings) | Reject express → `$310` fallback |
| --- | --- |
| ![Recommended $198 split order receipt](./docs/screenshots/05-receipt-198.jpg) | ![Fallback $310 single-supplier plan](./docs/screenshots/06-reject-310.jpg) |

## Architecture

```mermaid
flowchart LR
  Judge[Judge browser] --> UI[PitStop dashboard]
  UI -->|useQuery / mutations| Convex[Convex backend]
  Convex --> Demo[Scheduled fixture agents]
  Convex --> Solver[Integer-cent solver]
  Convex --> HTTP[HTTP supplier fixtures]
  Convex -.->|gated| Anchor[Anchor Browser]
  Demo --> HTTP
  Anchor --> HTTP
```

## Features

- Interactive simulation with the original mission board
- Convex realtime demo missions, settings, quotes, interventions, and events
- Local fallback labeled `LOCAL FALLBACK` when Convex is unavailable
- Judge scenarios: Thursday Rescue, Strict CFO, Friday Flexible, Auto-Pass
- Integer-cent solver: `$198` split vs `$310` fallback, `$112` potential savings
- Exclusive 120s operator lease, heartbeat, and expiry
- Gated live three-agent orchestration with capacity limits and TTL cleanup
- Decision JSON/Markdown copy and print-ready PO review

## Partner stack

- Convex: schema, queries, mutations, scheduled functions, HTTP fixtures, crons
- Anchor Browser: live sessions, scoped viewer tokens, human intervention, handback

## Local setup

```bash
npm install
npx convex dev
npm run dev
```

Copy `.env.example` to `.env.local` and set `VITE_CONVEX_URL`. Never put `ANCHORBROWSER_API_KEY` in Vite env files.

## Environment variables

Frontend:

- `VITE_CONVEX_URL`
- `VITE_CONVEX_SITE_URL`

Convex deployment:

- `CONVEX_DEPLOYMENT`
- `ANCHORBROWSER_API_KEY`
- `APP_ORIGIN`
- `PITSTOP_LIVE_ENABLED`
- `PITSTOP_SMOKE_ENABLED`
- `PITSTOP_MAX_SESSIONS`
- `PITSTOP_DAILY_START_LIMIT`
- `PITSTOP_OPERATOR_INVITE_HASH`

## Scripts

```bash
npm run typecheck
npx tsc -p convex --pretty false --noEmit
npm run lint
npm test
npx playwright test
npm run build
npm run test:preview
```

Latest local verification is in `docs/QA.md`. Production at https://pitstop-two-gilt.vercel.app labels itself `CONVEX REALTIME` after connect. The first paint can briefly show `LOCAL FALLBACK` until the Convex websocket is up.

## Live vs simulated

| Mode | Credits | Persistence | Label |
|---|---|---|---|
| Interactive simulation | none | browser storage, plus Convex when connected | `INTERACTIVE SIMULATION` |
| Public demo | none | Convex | `SIMULATED · PERSISTED IN CONVEX` |
| Live Anchor | paid, gated | Convex + Anchor | locked until the operator gate passes |

The seven live smoke checks remain blocked until a manual operator run succeeds. This repository does not claim that live gate has passed. The `/dev/handoff` harness is available only in local Vite development; production builds serve the dashboard on that path.

## Deployment

1. Deploy Convex production functions and set the server environment variables listed above.
2. Set `APP_ORIGIN` to the HTTPS frontend origin.
3. Build the Vite app with production `VITE_CONVEX_URL` and `VITE_CONVEX_SITE_URL`.
4. Host `dist/` with SPA fallback to `index.html`. `vercel.json` includes that rewrite and baseline security headers.
5. Rotate `ANCHORBROWSER_API_KEY` before any new paid session.

## License

MIT
