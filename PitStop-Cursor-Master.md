# PITSTOP | Cursor implementation brief

Build the working PitStop app inside my exported Gemini project. Read this entire brief before editing. Act as the implementation engineer. Inspect, implement, run, debug, verify and leave the app usable. Work in small stages, keep updates brief, and move on automatically after each successful check. Give me one clear instruction whenever my account, a human click or a permission is genuinely required. Never ask for a credential in chat.

## Definition of done

A print shop needs 100 units by Thursday. Three real Anchor Browser agents gather quotes from three fictional supplier portals that we control. One encounters a $118 shipping fee above a $100 rule. I can see the actual paused page, operate that browser, and give it back. The same running agent reads my choice and proceeds to a review page. Convex coordinates live progress, one exclusive operator, decision history and a verified $198 split plan. Anyone can watch a labeled replay of a successful run. The only final action is reviewing a proposed order. All supplier operations are fictional.

The critical path is one live takeover first, then three agents, then production polish. A simulated pass is insufficient for the live gate. Keep a short ignored local progress file with the gate results so a fresh Cursor context can resume without repeating billable work.

## 0. Protect the approved Gemini interface

1. Inspect the workspace, instructions, Git status, app entry, lockfile, scripts, fonts, assets, CSS, animations, routes and existing services. Treat my exported Gemini project as the approved source. If the workspace contains only this prompt, ask for the Gemini ZIP or source before creating replacement UI. You can still build the isolated smoke harness. Preserve unrelated work and all existing Git history. Never scaffold over the export.
2. Run the original app using its package manager and scripts before touching the visual components. Keep a reversible local source snapshot outside the tracked app, excluding credentials, dependencies and generated folders. Capture baseline screenshots at 1440×900, 1280×720 and 390×844 for all accessible states. Include launcher, three browsers, alert, takeover, handback, recommendation, history, replay and settings. Use a stable clock, matching fixtures, loaded fonts, the same browser and settled animations. Preserve source illustrations, icons, letter spacing, component geometry, responsive behavior and transitions. If I supplied reference screenshots, compare them with the running export first. Report missing assets.
3. Keep the existing UI framework and package versions wherever compatible. For a Vite React export, keep Vite and connect Convex directly. For an existing Next.js export, keep its current router. Avoid a framework migration merely for backend integration. Preserve the root DOM, CSS cascade, font assets, Tailwind version and component tree. Replace mock data sources through typed adapters, hooks and props. Reuse the existing controls and browser shells. Do not use flattened screenshots as the live interface. No new landing page, unsolicited restyling or component library.
4. The export wins all visual disagreements. Functional truth takes priority over sample numbers, fake status indicators and decorative controls. If screens are missing, extend the existing patterns locally. Fallback only: warm #F5F5F0, ink #141414, working #244BFF, intervention #FF4D24, complete #14804A, Geist and IBM Plex Mono. Match the original light Swiss dispatch board. Keep keyboard focus, accessible dialogs, reduced motion, real mobile takeover and readable amounts.

## 1. Build Break and development setup

Install the official skill at .agents/skills/buildbreak/SKILL.md and its two references, keeping these paths relative to that folder. Read all three before creating hackathon.md. Verify they are real Markdown. Preserve intentional local edits.

- https://raw.githubusercontent.com/waynesutton/buildbreak/main/skills/buildbreak/SKILL.md
- https://raw.githubusercontent.com/waynesutton/buildbreak/main/skills/buildbreak/references/log-format.md
- https://raw.githubusercontent.com/waynesutton/buildbreak/main/skills/buildbreak/references/partners.md

Follow its start, update and check workflows offline with local evidence. Use one root hackathon.md. Record actual milestones, including the Gemini starting point, dates, partner evidence, specific source paths, tests and limitations. Redact private information. Never invent deployed URLs, run outcomes or usage. Show the log at handoff. If the skill cannot be fetched, report the specific issue and continue independent implementation. Check https://buildbreak.sh/ for the current submission requirements at handoff.

I authorize local project work, dependency installation, test tooling, running the project, and syncing development functions to the selected PitStop Convex development project. Use the existing PitStop deployment if present. If a project must be selected, let me choose or create a dedicated PitStop project through the CLI. Do not reuse or overwrite BotGauntlet or another unrelated deployment. Never commit, push, deploy production, open a public tunnel, publish a frontend, change billing or submit on my behalf.

Use the real convex package and generated types. Put the provider in the existing app once. Use VITE_CONVEX_URL for Vite or NEXT_PUBLIC_CONVEX_URL for Next.js. Check the installed CLI help before suggesting flags. Keep .env files ignored. Supply .env.example with names and placeholders only. Separate frontend settings from Convex server environment variables.

Convex server environment:

- ANCHORBROWSER_API_KEY — set privately in the selected deployment's Environment Variables.
- APP_ORIGIN — fixed, trusted HTTPS origin serving the supplier fixtures, reachable by Anchor. Verify the exact route from a signed-out browser. Localhost on my laptop cannot be reached directly by a cloud browser.
- PITSTOP_LIVE_ENABLED — false until I enable live starts. The smoke route uses a separate operator-only gate.
- PITSTOP_SMOKE_ENABLED — default false. Allow one explicitly started smoke attempt per authorized run.
- PITSTOP_MAX_SESSIONS — 3, shared across provisioning, waiting and running jobs within this project.
- PITSTOP_DAILY_START_LIMIT — 12 browser starts initially, including smoke tests. Adjust for available quota and actual cost.
- ANCHOR_WEBHOOK_SECRET — optional, only if verified webhooks are implemented.

Never put secrets, raw provider responses, interactive URLs, or CDP endpoints in public queries, frontend environment variables, screenshots, reports or logs. Never require a separate LLM key for Anchor's managed agent. Avoid extra partners and phone alerts for this version.

## 2. First functional milestone: one live takeover

Do this BEFORE wiring the full dashboard. Use a tiny isolated /dev/handoff page outside the approved UI, gated to the development operator and disabled in production. Build the fixture as the first usable version of Paperline checkout. Keep the dashboard local if desired. Only the fictional checkout needs to be accessible to Anchor. If no reachable origin exists, prepare a self-contained fixture for a user-approved test host and give me the shortest exact publishing instructions. Do not expose the rest of my development workspace. Verify access before spending credits.

Read primary documentation and inspect installed types before calls:

- https://docs.anchorbrowser.io/agentic-browser-control/human-in-the-loop
- https://docs.anchorbrowser.io/agentic-browser-control/ai-task-completion
- https://docs.anchorbrowser.io/api-reference/browser-sessions/start-browser-session
- https://docs.anchorbrowser.io/api-reference/browser-sessions/create-session-tokens
- https://docs.anchorbrowser.io/api-reference/browser-sessions/revoke-session-token
- https://docs.anchorbrowser.io/webhooks/events
- https://docs.convex.dev/scheduling/scheduled-functions

Use one headful managed browser-use session with an explicit short provider lifetime and a separate watchdog. Use the official SDK in Convex Node actions when compatible, otherwise documented REST. Validate runtime responses. Confirm session lifetime units and selected model capabilities. Use an action that returns quickly after reserving a run. Schedule independent work for agent execution, request detection and cleanup. The dashboard must be able to receive an intervention while the managed task is still pending.

### Test fixture

Give the checkout a unique cart reference, the 50-unit lot, $40 merchandise, Standard $0 arriving Friday and Express $118 arriving Thursday. Start with Standard selected. Include a harmless optional “Receiving desk” choice of Dock A, Dock B or Dock C, initially unset. Preserve state within that session. When I choose a desk, generate a short random visible check code in the portal. Reaching review must require the human decision and must show the selected desk, code, cart reference, method, arrival and total. Never use real payments or logins.

### Exact live test

1. Run offline contract checks first. Require one deliberate Start live test click in the gated harness. Provide the exact URL, the actions I need to take and the expected outcome. Never launch on page load, reload, hot reload or CI. Reserve exactly one browser and one task. Deduplicate retries. Keep enough time for human interaction, for example a 120-second decision deadline inside a 180-second session if supported. No automatic paid reruns.
2. Create a regular interactive-capable session. Keep the initial viewer watch-only using a token scoped to live_view_read_only. A session created as permanently read-only cannot later become interactive by minting a token. Treat every viewer URL as a bearer credential. Keep the session ID and provider token IDs private. The client gets only the short-lived viewer URL authorized for its role.
3. Launch the managed task inside the existing session with humanIntervention enabled and a bounded step count. With the SDK verify sessionId alongside taskOptions. With REST verify the current sessionId query parameter for perform-web-task. Guard against a second session. Use this trusted agent task:

   “In this fictional checkout, find the cheapest shipping that arrives Thursday. If its fee exceeds $100, request human intervention before changing shipping or proceeding. Give the exact fee and date. Wait for my decision. After I return control, inspect the current page again. Keep my chosen desk and shipping selection. If approved, navigate to Review, read back the visible desk, check code, cart reference, delivery and total, then stop. If declined, stop without continuing. Stay on this site. Never place an order.”

4. Poll the pending-intervention queue for this session from a separate bounded server action. The documented SDK operation is Agent.getRequestedHumanIntervention. Match the real request ID. Support intervention.requested and intervention.resolved later if useful, with verified signatures, duplicate suppression and reconciliation. Never infer a pause from the fee appearing or a timer expiring. If the agent skips the gate the test fails.
5. Show the actual paused checkout and the pending request. Verify the observer cannot interact. When I click Take the wheel, atomically acquire an exclusive operator lease in Convex and issue a fresh single-use interactive live_view URL for that session. Mount its iframe only for the authorized lease holder. Verify it is usable. Ask me to choose Express and any receiving desk inside that browser, then click Approve $118 & hand back. Keep a Reject & stop option. Never send the desk or random code in the handback message.
6. End interactive access by unmounting the controlling iframe and revoking its token by ID. Anchor's token revocation blocks new connections but existing connections may stay open. Confirm the original controlling surface was removed. Enforce authority at the fictional portal as well: bind sensitive transitions to the active phase and lease generation, invalidate stale operations on handback and reject duplicate approvals. If the controlling client disappears or control is uncertain, fail closed, end the session and mark it interrupted. Do not promise provider-wide disconnection without evidence.
7. Resolve the actual pending request once using the documented Agent.respondToHumanIntervention with the matching requestId and a response such as “Approved for the current quote. Re-read the current selection and continue to Review.” Do not launch a second task or issue a redundant manual resume. For a decline, explicitly prohibit continuation and validate that the checkout cannot advance. Reconnect the read-only viewer to the same session.
8. Verify the original running task reaches Review, reports the human-selected desk and code without being told either value, and returns the same cart reference, Thursday and $158. Compare against independent fixture state and confirm one provider session and one task. Capture elapsed time from request to operator action, handback to resumed activity and completion. Close the session on every terminal path. Confirm cleanup, including partial provisioning failures and abandoned tabs.

### Gate report

Write PASS, FAIL or BLOCKED for real intervention, watch-only access, exclusive control, actual human input, same-session continuation, correct review and cleanup. Keep a sanitized proof record with no tokens. If the provider cannot support interactive takeover, report the precise cause. Test decision-only approval as a separately labeled fallback when authorized. A new agent task in the old browser is a restart, not proof of resuming the same task.

If credentials, hosting or the human click are pending, finish the test harness, give one precise handoff and continue independent local work using an explicit simulation adapter. Never report the real gate as passed, activate unverified takeover for judges or use credits to scale to three agents before this gate passes. Resume the gate when the missing input arrives.

## 3. Implement the real supplier mission

Use reusable portal components for three original sites under my trusted origin. Each has an isolated per-run cart, its own navigation and the exported visual style. No portal redirects, arbitrary URLs or real-world checkout. Give the agent only the job, allowed site, objective and approval rules. Keep the expected quotes and test answers out of the agent prompt. Require real navigation and extraction in live mode.

| Supplier | Browser task | Expected fixture evidence |
| --- | --- | --- |
| Northstar | Search SKU, check inventory, open delivery estimate | 100 for $142 delivered Friday. Late for Thursday. |
| Paperline | Inspect full-order quote and alternative lot, reveal shipping at checkout | 100 for $310 delivered Thursday. Separate lot of 50 for $40 plus $118 express Thursday, or $0 standard Friday. |
| Stockroom | Open wholesale listing and validate stock and delivery | 50 available for $40 including Thursday delivery. |

The full-order option and half lot at Paperline are mutually exclusive. Use one unit type and actual fixed demo dates with a named timezone. Default order value $900, demand 100, Thursday deadline, shipping approval threshold $100. Define the threshold on individual separately quoted shipping fees. Make dates and quantities clear. Use a deterministic solver with integer cents, fixed lot sizes, stock constraints, due dates, explicit coverage and one charge per shipment. Enumerate feasible exact-quantity plans. Rank by delivered cost with deterministic tie handling. A price unknown or still being researched must never default to zero.

- Show A as late. B's express lot costs $158. B plus C costs $198 for 100 on Thursday, $112 below the $310 eligible single-source quote. $118 exceeds the threshold by $18. Mark savings as potential. No claims of booked stock, realized profit or executed purchases.
- Compute these figures from evidence. If C is pending when B pauses, show the $118 question promptly and defer the comparison until verified. Keep other agents working. Give each its own completion and error states. Never hardcode successful output or scrape values from internal fixture data in live mode.
- Present Approve $118 shipping, Take the wheel and Reject fee. Approval is permission to prepare this quote only. Bind each decision to its run, request ID, quote version, currency, quantity, method, price and expiry. Changed terms require a fresh decision. The supplier server must block progression on an unapproved charge even if the AI clicks Continue. The raw browser cannot grant spending authority. Show an explicit confirmation after an interactive change.
- Declining express or choosing Standard excludes that Thursday half-lot solution. Show the still-valid $310 Thursday full-order quote if verified. A Friday deadline can make Northstar eligible. A threshold of $118 or $150 allows $118 through without a fee prompt. Human review of the final plan is always required. If no valid plan exists, explain the missing stock or date constraint. Avoid unsupported editable inputs.
- The receiving-desk proof is required for the isolated test only. In production let the judge directly inspect shipping, change a real selection, then hand back. Keep ordinary approval to one click when the quote is unchanged.

## 4. Convex architecture

Use one frontend data interface for the export's simulator, live provider and read-only replay. Keep the original presentation components. Connect subscriptions to observable state. Anchor supplies the live iframe directly. Store lightweight events and evidence in Convex, never video frames.

Use validated, indexed tables or equivalent:

- missions — owner, scenario version, rules snapshot, mode, status, timestamps, deadline, result.
- agents — mission, supplier, status, current observed step, timestamps, attempt generation, normalized quote references.
- quotes — supplier, lot, stock, delivery, item cents, freight cents, total, currency, version and sanitized supporting evidence.
- interventions — request reference, reason, threshold, decision, owner lease, lease generation, expiry, resolution and handoff times.
- events — ordered bounded mission events with timestamp, actor, type and sanitized display payload. Use these for history and replay.
- private session and capacity records — provider identifiers, task and cleanup state, reservations, expiration, idempotency and budget counters. Expose only minimal authenticated projections.

Use queries for live reads, atomic mutations for state changes and internal scheduled actions for Anchor calls, periodic reconciliation and cleanup. Keep mission status derived from independent agent states. Distinguish investigating, waiting for operator, human controlling, returning control, resumed, quote verified, late, interrupted and closed. Ignore stale callbacks. Preserve valid partial findings.

Use authenticated or session-scoped operator access. Bind an isolated anonymous judge workspace to an unguessable credential if the export has no login. A mission ID alone must never authorize access. Check access on every command and evidence read. Limit public live starts server-side. Enforce one operator per intervention with atomic claim, heartbeat, expiry and generation checks. In a second authorized tab show “Another operator is controlling this browser.” Never grant a second active control connection on a simple lease timeout.

Reserve all three slots atomically before a live mission. Use one browser per supplier with bounded steps, deadlines and explicit close on success, failure, cancellation and abandonment. A delayed create after cancellation must close immediately. Never blindly repeat a billable create or task-start call after an ambiguous response. Add a scheduled cleanup watchdog, idempotent release, a kill switch and visible capacity errors. Keep replay available when live runs are disabled.

## 5. Connect the approved experience

- Launcher opens the supplier rescue in one action. Keep the existing Gemini launch transition. Use a clearly labeled simulation for local work, a verified replay for ordinary visitors and an explicit Run live button for eligible users. Never replace a failed live run silently.
- Dashboard updates three browser panes, real milestones and a single focal decision. Avoid fake progress percentages, invented agent thoughts and made-up uptime. When a session ends, replace the disconnected viewer with a verified quote or sanitized final snapshot. Never show a stored image with a Live badge.
- Takeover expands the selected browser, keeps other agents visible and shows decision impact, current operator and elapsed control time. Unmount the interactive iframe before returning control. Only show resumed after real progress. Preserve the original exported transitions and keyboard paths.
- Results include itemized costs, alternate plan, arrival, verified quantities, decision history and measured human time. Support review, export via print stylesheet, restart, search, history, settings and replay. Replay reconstructs recorded events and approved snapshots with play, pause, seek, speed and jump to intervention. Replaying spends zero credits. Mark reconstructed visuals and fixture examples accurately.
- Keep presentation mode for the motion film. Provide clean 16:9 states at dispatch, fee discovery, human takeover, handback and $198 result. Save sanitized screenshots with a small cue sheet from an actual successful run. Preserve the demo-source disclosure. No walkthrough video recording is required.

## 6. Test, compare and deliver

Use existing project tooling. Add targeted tests at the provider boundary and for the solver, lifecycle, and human approvals. The regular suite must block real paid traffic. Run lint, type checking, tests, production build and browser checks. Use an explicit operator-run smoke action for live tests. Report a separately verified three-agent run only after it actually completes.

Verify all of the following:

1. Default $198 plan, $112 difference, exact quantities, $18 rule overage, $310 rejection alternative, threshold equality and Friday deadline. Missing evidence and expired quote cases.
2. Two tabs competing for control, duplicated approval, stale lease, interrupted operator, reload, provider timeout, quota error, cleanup and late callback. Confirm that B's pause never stalls A and C.
3. The real agent sees a manually changed field and continues in the original session. Verify using provider and portal evidence. Record separately if the direct approval option succeeds while interactive control fails.
4. Compare pre/post screenshots using identical deterministic data and browser settings in every available state. Inspect visual diffs and repair unintended changes to fonts, geometry, icons, responsive layout, shadows, branding and animation. Only variable live content should differ. List any unverified visual state. Test the actual browser iframe on desktop and mobile.
5. Verify no private provider data in the public interface, event history, replay, screenshots, client bundle or documentation. Verify clean install, real subscriptions, export and zero paid requests in replay.

Maintain a short README with setup, environment locations, cloud development target, fixture hosting, manual smoke test, limits, recovery, deployment instructions and demo paths. Update hackathon.md with real evidence and run the official check. Prepare a concise submission description and an accurate list of remaining publication steps. Keep the existing public URL and repository fields pending until verified.

Finish with the local URL, first meaningful test result, exact commands and outcomes, design comparison, integration status by mode, known limitations, missing user actions and a link to hackathon.md. Be precise about what actually ran. Start now by locating my Gemini export and capturing its baseline, then implement the single-session live handoff test.
