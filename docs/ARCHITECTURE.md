# Architecture

```mermaid
flowchart LR
  Judge[Judge or operator] --> UI[Vite React dashboard]
  UI --> Sample[Interactive simulation]
  UI --> Harness["/dev/handoff development only"]
  Harness --> Convex[Convex merry-ostrich-118]
  Convex --> Fixtures[HTTPS fictional portals]
  Convex --> Anchor[Anchor Browser API]
  Anchor --> Fixtures
  Convex --> Solver[Integer-cent solver]
```

Convex stores missions, leases, capacity, fixture carts, and sanitized evidence. Anchor runs the browser agent. Fixture pages hold desk and check-code values until a human chooses them. The agent is not given those values in the intervention reply.
