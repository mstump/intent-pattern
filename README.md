# Intent Pattern — Agent UI Protocol (AUP) Demo

A reference implementation of the **Agent UI Protocol** pattern: agents emit **intents** (not UI commands), humans retain **approval authority**, and the UI is a **materialized projection** of an event stream.

Built with TypeScript, Express, React, Zod, and Zustand.

## Quick Start

```bash
npm install
cd server && npm install && cd ..
cd client && npm install && cd ..
npm run dev
```

The Express server runs on `http://localhost:3001` and the React client on `http://localhost:5173`.

## Architecture

```plain
User ──► Chat Input
              │
              ▼
         POST /api/messages
              │
              ▼
     ┌────────────────┐
     │   Agent Layer   │  Parses natural language → intent
     └───────┬────────┘
             │ raw intent
             ▼
     ┌────────────────┐
     │  Safety Layer   │  3 gates: schema → permissions → policy
     └───────┬────────┘
             │ validated intent + policy
             ▼
     ┌────────────────┐
     │   Event Bus     │  publish(EventEnvelope) → SSE + internal handlers
     └───────┬────────┘
             │
     ┌───────┴────────┐
     │                 │
     ▼                 ▼
  SSE Clients     Intent Router
  (browser)       (executes on approval)
     │
     ▼
  ┌────────────────┐
  │  Projection     │  UIState = reduce(events)
  │  Reducer        │  Deterministic, replayable
  └────────────────┘
```

### Event Envelope

Every event in the system travels as a standardized envelope:

```json
{
  "id": "uuid",
  "type": "agent.intent.add_todo",
  "version": 1,
  "session": "session-uuid",
  "source": "agent",
  "payload": { "intent": "add_todo", "params": { "title": "Buy groceries" } },
  "policy": { "requiresApproval": true },
  "timestamp": 1711100000000
}
```

### Event Taxonomy

| Namespace         | Description                                                                  |
|-------------------|------------------------------------------------------------------------------|
| `agent.intent.*`  | Agent proposes an action                                                     |
| `agent.message`   | Agent sends a chat message                                                   |
| `ui.state.*`      | UI state transitions (approval_required, intent_resolved, todo_list_updated) |
| `user.action.*`   | User sends a message, approves, or rejects                                   |
| `system.result.*` | Execution outcomes (intent_executed, intent_rejected, error)                 |

### Safety Layer (`server/src/safety.ts`)

Three sequential gates between agent output and event bus:

1. **Schema Validation** — Zod validates intent name and parameters
2. **Permission Check** — Business rules (e.g., max 50 todos)
3. **UI Policy Engine** — Determines `requiresApproval` per intent type

### Session Model (`server/src/session.ts`)

All events are appended to an ordered event stream per session. On SSE connect, the server replays the full event log so the client can reconstruct UI state from scratch.

### Client Projection (`client/src/projection.ts`)

UI state is a pure function of events:

```js
UIProjection = events.reduce(projectEvent, initialState)
```

No imperative state mutations. The reducer handles every event type and produces messages, intents, and todos as materialized views.

## Configuring the Backend Agent

The agent is composed of four configurable layers. Each can be modified independently.

### 1. Intent Schema (`server/src/schemas.ts`)

The `IntentName` enum defines the **stable API surface** — the set of actions the agent is allowed to propose. Each intent has a corresponding Zod param schema in `IntentParamSchemas`:

```typescript
export const IntentName = z.enum([
  "add_todo",
  "complete_todo",
  "delete_todo",
  "uncomplete_todo",
]);

export const IntentParamSchemas = {
  add_todo: z.object({ title: z.string().min(1) }),
  complete_todo: z.object({ todoId: z.string().uuid() }),
  // ...
};
```

The agent **cannot emit intents outside this set**. Adding an intent here is the first step; removing one here is sufficient to disable it everywhere.

You must also add a corresponding `agent.intent.<name>` entry to the `EventType` enum in the same file.

### 2. NL Parser (`server/src/agent.ts`)

The `parseIntent()` function maps natural language input to a `ParsedIntent`. It uses regex-based pattern matching and fuzzy todo reference resolution:

```typescript
function parseIntent(input, todos): ParsedIntent | null {
  // "add a todo to buy groceries" → { intent: "add_todo", params: { title: "Buy groceries" } }
  // "complete the first todo"     → { intent: "complete_todo", params: { todoId: "..." } }
  // "show my todos"               → { intent: "show_todos", params: {} }
}
```

- `show_todos` is a **read-only pseudo-intent** — it produces an `agent.message` directly and never enters the safety gates or approval flow.
- `findTodoByReference()` resolves references like `#1`, `first`, `last`, or partial title matches against the current todo list.

To support new natural language patterns for an existing intent, add a new regex branch here. To support an entirely new intent, follow the [Adding a New Intent](#adding-a-new-intent) checklist below.

### 3. Safety Gates (`server/src/safety.ts`)

Three sequential gates that every intent passes through before reaching the event bus:

**Gate 1 — Schema Validation** (`validateIntent`): Checks that the intent name is in `IntentName` and that params match the Zod schema. Rejects malformed intents with an error message back to the user.

**Gate 2 — Permission Check** (`checkPermissions`): Enforces business rules. Receives a `PermissionContext` with the intent name, params, and current state (e.g., `todoCount`). Return `{ allowed: false, reason: "..." }` to block an intent.

```typescript
// Example: limit total todos
if (ctx.intent === "add_todo" && ctx.todoCount >= 50) {
  return { allowed: false, reason: "Todo limit reached (max 50)" };
}
```

To add new rules, add conditions to `checkPermissions()`. Extend `PermissionContext` if you need more state (e.g., user role, time of day).

**Gate 3 — UI Policy Engine** (`resolvePolicy`): Determines whether an intent requires user approval. Two lists control the behavior:

```typescript
const ALWAYS_APPROVE: IntentNameType[] = [];   // always require approval
const AUTO_EXECUTE: IntentNameType[] = [];      // skip approval, execute immediately
```

- If an intent is in `AUTO_EXECUTE`, it runs without approval.
- If an intent is in `ALWAYS_APPROVE`, it always requires approval.
- **Default**: all intents require approval (safest behavior).

For example, to let the agent add todos without asking:

```typescript
const AUTO_EXECUTE: IntentNameType[] = ["add_todo"];
```

### 4. Intent Router (`server/src/intent-router.ts`)

Executes **only after** a user approves an intent (or immediately if `requiresApproval` is `false`). Maps each intent type to domain mutations and result events:

```typescript
export function routeApprovedIntent(intent: IntentRecord): void {
  switch (intent.intent) {
    case "add_todo": {
      const todo = state.addTodo(intent.payload.title as string);
      // emit system.result.intent_executed
      // emit ui.state.todo_list_updated
    }
    // ...
  }
}
```

`routeRejectedIntent()` handles the rejection path — emitting a `system.result.intent_rejected` event with a user-facing message.

### Data Flow Summary

```plain
User input
  → agent.ts: parseIntent()        NL → structured intent
  → safety.ts: validateIntent()    Gate 1: schema check
  → safety.ts: checkPermissions()  Gate 2: business rules
  → safety.ts: resolvePolicy()     Gate 3: approval policy
  → event-bus.ts: publish()        Broadcast to SSE + handlers
  → [user approves]
  → intent-router.ts: route()      Domain mutation + result events
```

### Adding a New Intent

1. Add the intent name to `IntentName` enum in `server/src/schemas.ts`
2. Add a param schema to `IntentParamSchemas` in `server/src/schemas.ts`
3. Add `agent.intent.<name>` to the `EventType` enum in `server/src/schemas.ts`
4. Add NL parsing logic in `server/src/agent.ts` (`parseIntent` function)
5. Add permission/policy rules in `server/src/safety.ts` if needed
6. Add an execution handler in `server/src/intent-router.ts` (`routeApprovedIntent`)
7. Add the event type to `EVENT_TYPES` in `client/src/useEventStream.ts`
8. Handle any new event types in `client/src/projection.ts` (`projectEvent`)

## Project Structure

```plain
server/
  src/
    index.ts          Express server, routes, SSE endpoint
    schemas.ts        Zod schemas: events, intents, todos, API requests
    store.ts          Zustand vanilla store (domain state)
    session.ts        Session model + event stream
    event-bus.ts      Publish/subscribe + SSE client management
    safety.ts         Schema validation, permissions, policy engine
    agent.ts          NL parsing → intent emission through safety gates
    intent-router.ts  Routes approved intents → domain mutations → result events

client/
  src/
    types.ts          TypeScript types mirroring server schemas
    projection.ts     Event-sourced projection reducer
    useEventStream.ts SSE hook feeding events into projection
    api.ts            REST client (send message, resolve intent)
    App.tsx           Main layout
    components/
      ChatWindow.tsx  Chat UI with message input
      IntentCard.tsx  Approve/Reject buttons for pending intents
      TodoList.tsx    Live TODO list
      EventLog.tsx    Real-time event stream viewer
```

## Example Interaction

```plain
You: "Add a todo to buy groceries"

  → user.action.send_message  { content: "Add a todo to buy groceries" }
  → agent.intent.add_todo     { intent: "add_todo", params: { title: "Buy groceries" } }
  → ui.state.approval_required { intentId: "...", description: "Add a new todo: \"Buy groceries\"" }
  → agent.message             { content: "I'd like to: **Add a new todo: \"Buy groceries\"** ..." }

[User clicks Approve]

  → user.action.approve        { intentId: "..." }
  → ui.state.intent_resolved   { intentId: "...", status: "approved" }
  → system.result.intent_executed { message: "Added todo: \"Buy groceries\"" }
  → ui.state.todo_list_updated { todos: [...] }
```

## License

See [LICENSE](./LICENSE).
