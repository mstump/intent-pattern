import { z } from "zod";

// ── Todo ──
export const TodoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  completed: z.boolean(),
  createdAt: z.string().datetime(),
});
export type Todo = z.infer<typeof TodoSchema>;

// ── Intent types (stable API surface) ──
export const IntentName = z.enum([
  "add_todo",
  "complete_todo",
  "delete_todo",
  "uncomplete_todo",
]);
export type IntentName = z.infer<typeof IntentName>;

// ── Intent param schemas (per intent type) ──
export const IntentParamSchemas = {
  add_todo: z.object({ title: z.string().min(1) }),
  complete_todo: z.object({ todoId: z.string().uuid() }),
  delete_todo: z.object({ todoId: z.string().uuid() }),
  uncomplete_todo: z.object({ todoId: z.string().uuid() }),
} as const;

// ── Event taxonomy ──
// agent.intent.*  — agent proposes an action
// ui.state.*      — UI state transition
// user.action.*   — user does something
// system.result.* — execution outcome
export const EventType = z.enum([
  // Agent intents
  "agent.intent.add_todo",
  "agent.intent.complete_todo",
  "agent.intent.delete_todo",
  "agent.intent.uncomplete_todo",
  "agent.message",

  // UI state transitions
  "ui.state.approval_required",
  "ui.state.intent_resolved",
  "ui.state.todo_list_updated",

  // User actions
  "user.action.send_message",
  "user.action.approve",
  "user.action.reject",

  // System results
  "system.result.intent_executed",
  "system.result.intent_rejected",
  "system.result.error",
]);
export type EventType = z.infer<typeof EventType>;

// ── Policy ──
export const EventPolicy = z.object({
  requiresApproval: z.boolean(),
});
export type EventPolicy = z.infer<typeof EventPolicy>;

// ── Event Envelope (the core of AUP) ──
export const EventEnvelope = z.object({
  id: z.string().uuid(),
  type: EventType,
  version: z.number().int().positive(),
  session: z.string(),
  source: z.enum(["agent", "user", "system"]),
  payload: z.record(z.unknown()),
  policy: EventPolicy.optional(),
  timestamp: z.number(),
});
export type EventEnvelope = z.infer<typeof EventEnvelope>;

// ── Intent status tracking ──
export const IntentStatus = z.enum(["pending", "approved", "rejected"]);
export type IntentStatus = z.infer<typeof IntentStatus>;

export const IntentRecord = z.object({
  id: z.string().uuid(),
  intent: IntentName,
  payload: z.record(z.unknown()),
  description: z.string(),
  status: IntentStatus,
  eventId: z.string().uuid(),
  createdAt: z.number(),
});
export type IntentRecord = z.infer<typeof IntentRecord>;

// ── API request schemas ──
export const SendMessageRequest = z.object({
  content: z.string().min(1),
});

export const ResolveIntentRequest = z.object({
  intentId: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
});
