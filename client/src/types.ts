// ── Event Envelope (mirrors server) ──
export interface EventEnvelope {
  id: string;
  type: string;
  version: number;
  session: string;
  source: "agent" | "user" | "system";
  payload: Record<string, unknown>;
  policy?: { requiresApproval: boolean };
  timestamp: number;
}

// ── Domain types ──
export interface Todo {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export interface IntentRecord {
  id: string;
  intent: string;
  payload: Record<string, unknown>;
  description: string;
  status: "pending" | "approved" | "rejected";
  eventId: string;
  createdAt: number;
}

// ── Chat message (projected from events) ──
export interface ChatMessage {
  id: string;
  source: "user" | "agent" | "system";
  content: string;
  intentId?: string;
  timestamp: number;
}

// ── UI Projection (the materialized view of events) ──
export interface UIProjection {
  session: string | null;
  messages: ChatMessage[];
  intents: IntentRecord[];
  todos: Todo[];
  events: EventEnvelope[];
  replayComplete: boolean;
}
