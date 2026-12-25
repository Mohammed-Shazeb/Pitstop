# Hackathon log

- **Project:** PitStop
- **Event:** Build Break
- **What it does:** Dispatches browser agents to gather fictional supplier quotes, pauses for a human shipping decision, and prepares a verified purchase plan for review.
- **Live app:** https://pitstop-two-gilt.vercel.app
- **Repo:** https://github.com/Mohammed-Shazeb/Pitstop.git
- **Frontend:** Vercel
- **Convex deployment:** https://impartial-greyhound-342.convex.cloud
- **Components:** none
- **Partner stack:** convex, anchorbrowser
- **Convex features:** schema, tables, indexes, queries, mutations, actions, scheduled functions, HTTP actions, crons
- **Auth:** none
- **AI models:** Anchor managed browser-use agent
- **Started:** 2026-12-23T16:40:25Z
- **Last updated:** 2026-12-25T18:52:40Z

## Partner evidence

- **Convex:** schema, queries, mutations, actions, HTTP fixture routes, scheduled demo steps, and cleanup crons (`convex/schema.ts`, `convex/demo.ts`, `convex/smoke.ts`, `convex/smokeNode.ts`, `convex/http.ts`, `convex/crons.ts`)
- **Anchor Browser:** session create, scoped live-view tokens, async perform-web-task, and human-intervention polling against `api.anchorbrowser.io` (`convex/lib/anchorRest.ts`, `convex/smokeNode.ts`, `convex/liveNode.ts`). Live three-agent execution stays locked until the smoke gate passes.

## Log

### 2026-12-23 - working tree
Started from the approved Gemini single-file export `pitstop.tsx`. The original simulated dispatch board was wrapped in Vite and run locally without changing the presentation component. Baseline screenshots were captured for launcher, settings, history, replay, three browsers, alert, takeover, handback, and recommendation.

Created a dedicated PitStop Convex development project and synced schema plus smoke-harness functions. Supplier fixtures are served from the Convex site origin. The live Anchor takeover gate has not been run yet. The approved dashboard is still the local simulated UI. No public frontend URL exists.

### 2026-12-23 - later working tree
A later live smoke attempt reached a real $118 Thursday intervention, then failed when the provider session completed. Capacity was released. That attempt is historical evidence, not a gate pass.

The development harness now requires a server-side operator invitation, idempotent start actions, a ten-minute shared deadline, fixture capabilities, and independent review validation. Production builds no longer include the harness. The sample dashboard uses the integer-cent solver and labels itself Interactive simulation. Northstar, Paperline, and Stockroom fixture pages are served from the Convex site. Live three-agent execution remains locked. No public frontend URL exists.

### 2026-12-25 - working tree
Rechecked the local sample and Convex fixtures. The production preview still labels itself Interactive simulation and completes the $198 approval path and the $310 rejection path. Settings, history, replay, activity, fee-limit, and deadline controls work in the sample. Fixture health, Northstar, Stockroom, and capability checks respond on the Convex site. Live readiness is still locked: live mode is off and the smoke gate has not passed. There is still no Git repository and no public frontend URL.

### 2026-12-25 - later working tree
The dashboard now talks to Convex when `demo.health` is available, and otherwise labels itself LOCAL FALLBACK. Public demo missions, scheduled fixture quotes, policy pauses, solver results, leases, and judge scenarios are in source and covered by convex-test plus a fake Anchor provider. The existing Convex deployment still does not expose `demo:health`, so the local preview currently runs the labeled fallback. Live readiness remains locked. The seven live checks stay BLOCKED. No paid session was started. There is still no Git repository and no public frontend URL.

### 2026-12-25 - closeout working tree
Closeout verification passed locally: typecheck, Convex TypeScript, lint, 38 unit tests, 12 Playwright tests, production build, and 9 production-preview Playwright checks. The production preview completed Thursday Rescue at $198 with $112 / 36.1% savings, the $310 reject path, Strict CFO, Friday Flexible at $142, Auto-Pass with 0 pauses, judge utilities, and `/dev/handoff` as the dashboard. Mobile header overflow at 390×844 was fixed. `demo:health` is still missing on the current Convex deployment, so the preview stays on LOCAL FALLBACK until `npx convex dev` syncs. Live Anchor remains locked. No paid session, Git commit, public frontend, or production deploy was made.

### 2026-12-25 - launch working tree
Deployed Convex production functions to `impartial-greyhound-342` with `demo:health` healthy, `APP_ORIGIN` set to the Vercel production URL, and live flags kept off. Pushed the public GitHub repository and deployed the Vite frontend to Vercel at https://pitstop-two-gilt.vercel.app. Live checks showed CONVEX REALTIME, the $198 approval path, the $310 reject path, and production `/dev/handoff` as the dashboard. Anonymous unauthenticated HTTP check on https://pitstop-two-gilt.vercel.app returned `200` (no Vercel login wall). The seven live Anchor checks remain BLOCKED.
