# CLAUDE.md

## Project

This is an Agent UI Protocol (AUP) reference implementation — a TODO app where an AI agent proposes **intents** that require human approval before execution. Events flow through a structured bus and the UI is a materialized projection of the event stream.

## Tech Stack

- **Server**: TypeScript, Express, Zod (validation), Zustand (vanilla store)
- **Client**: TypeScript, React (Vite), CSS
- **Communication**: Server-Sent Events (SSE)

## Development

```bash
npm run dev          # starts both server (3001) and client (5173)
npm run dev:server   # server only
npm run dev:client   # client only
```

## Key Architecture Patterns

### Event Envelope

All events use a standard envelope: `{ id, type, version, session, source, payload, policy, timestamp }`. Types are namespaced: `agent.intent.*`, `agent.message`, `ui.state.*`, `user.action.*`, `system.result.*`.

### Safety Gates (server/src/safety.ts)

Every agent intent passes through 3 gates in order:
1. Schema validation (Zod)
2. Permission check (business rules)
3. UI policy (determines `requiresApproval`)

Never bypass these gates. New intent types must be added to all three.

### Intent Router (server/src/intent-router.ts)

Only executes **after** user approval. Maps intent type → domain mutation → result events. Add new intent handlers here.

### Projection Reducer (client/src/projection.ts)

Client state is derived purely by reducing the event stream. No imperative setState calls outside the reducer. To handle a new event type, add a case to `projectEvent()`.

### Session Replay

On SSE connect, the server replays the full event log. The client reducer processes all replayed events to reconstruct state. No separate "state sync" endpoint needed.

## Configuring the Backend Agent

The agent has four layers, each in its own file:

1. **Intent schema** (`schemas.ts`) — `IntentName` enum + `IntentParamSchemas` define the allowed intent surface. The agent cannot emit intents outside this set. Also add `agent.intent.<name>` to the `EventType` enum.
2. **NL parser** (`agent.ts`) — `parseIntent()` maps user text to `{ intent, params, description }` via regex. `show_todos` is a read-only pseudo-intent that bypasses safety gates entirely. `findTodoByReference()` resolves `#1`, `first`, `last`, or partial title matches.
3. **Safety gates** (`safety.ts`) — Three sequential gates:
   - `validateIntent()` — Zod schema check on intent name + params
   - `checkPermissions()` — Business rules; extend `PermissionContext` for new state
   - `resolvePolicy()` — Returns `{ requiresApproval }`. Two lists: `AUTO_EXECUTE` (skip approval) and `ALWAYS_APPROVE`. Default: all intents require approval.
4. **Intent router** (`intent-router.ts`) — `routeApprovedIntent()` switch on intent type → domain mutation → result events. `routeRejectedIntent()` handles the rejection path.

### Key rules

- Never bypass safety gates — all agent intents must pass through all three
- `AUTO_EXECUTE` in `safety.ts` is the only way to skip user approval
- Read-only operations (like `show_todos`) should be handled directly in `agent.ts` without creating an intent record
- New domain state needed for permission checks: extend `PermissionContext` and pass it from `agent.ts`

## Adding a New Intent

1. Add the intent name to `IntentName` enum in `server/src/schemas.ts`
2. Add param schema to `IntentParamSchemas` in `server/src/schemas.ts`
3. Add `agent.intent.<name>` to `EventType` enum in `server/src/schemas.ts`
4. Add parsing logic in `server/src/agent.ts` (`parseIntent` function)
5. Add permission/policy rules in `server/src/safety.ts` if needed
6. Add execution handler in `server/src/intent-router.ts` (`routeApprovedIntent`)
7. Add event type to `EVENT_TYPES` array in `client/src/useEventStream.ts`
8. Handle any new event types in `client/src/projection.ts` (`projectEvent`)

## Code Conventions

- Server uses `.js` extensions in imports (ESM with TypeScript)
- Zod schemas are the source of truth for types; use `z.infer<>` for derived types
- Events are immutable once published — never mutate the event stream
- The Zustand store holds domain state (todos, intent records); chat messages are projected from events on the client
- CSS is plain (no CSS-in-JS or Tailwind); styles live in `client/src/App.css`
