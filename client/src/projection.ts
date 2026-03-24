import type { EventEnvelope, UIProjection, ChatMessage, IntentRecord, Todo } from "./types";

// ── Initial state ──
export const initialProjection: UIProjection = {
  session: null,
  messages: [],
  intents: [],
  todos: [],
  events: [],
  replayComplete: false,
};

// ── Projection reducer ──
// UI state = reduce(events)
// This is event sourcing for the UI — deterministic, replayable.
export function projectEvent(state: UIProjection, event: EventEnvelope): UIProjection {
  // Deduplicate
  if (state.events.some((e) => e.id === event.id)) {
    return state;
  }

  const newState = { ...state, events: [...state.events, event] };

  if (!newState.session) {
    newState.session = event.session;
  }

  switch (event.type) {
    // ── User sends a message ──
    case "user.action.send_message": {
      const msg: ChatMessage = {
        id: event.id,
        source: "user",
        content: event.payload.content as string,
        timestamp: event.timestamp,
      };
      return { ...newState, messages: [...newState.messages, msg] };
    }

    // ── Agent sends a message ──
    case "agent.message": {
      const msg: ChatMessage = {
        id: event.id,
        source: "agent",
        content: event.payload.content as string,
        intentId: event.payload.intentId as string | undefined,
        timestamp: event.timestamp,
      };
      return { ...newState, messages: [...newState.messages, msg] };
    }

    // ── Agent emits an intent ──
    case "agent.intent.add_todo":
    case "agent.intent.complete_todo":
    case "agent.intent.delete_todo":
    case "agent.intent.uncomplete_todo": {
      // Intent events are informational; the actual intent record
      // comes from ui.state.approval_required
      return newState;
    }

    // ── UI state: approval required ──
    case "ui.state.approval_required": {
      const intent: IntentRecord = {
        id: event.payload.intentId as string,
        intent: event.payload.intent as string,
        payload: event.payload.params as Record<string, unknown>,
        description: event.payload.description as string,
        status: "pending",
        eventId: event.payload.intentEventId as string,
        createdAt: event.timestamp,
      };
      // Deduplicate intents
      if (newState.intents.some((i) => i.id === intent.id)) {
        return newState;
      }
      return { ...newState, intents: [...newState.intents, intent] };
    }

    // ── UI state: intent resolved ──
    case "ui.state.intent_resolved": {
      const intentId = event.payload.intentId as string;
      const status = event.payload.status as "approved" | "rejected";
      return {
        ...newState,
        intents: newState.intents.map((i) =>
          i.id === intentId ? { ...i, status } : i
        ),
      };
    }

    // ── System result: intent executed ──
    case "system.result.intent_executed": {
      const msg: ChatMessage = {
        id: event.id,
        source: "system",
        content: event.payload.message as string,
        timestamp: event.timestamp,
      };
      return { ...newState, messages: [...newState.messages, msg] };
    }

    // ── System result: intent rejected ──
    case "system.result.intent_rejected": {
      const msg: ChatMessage = {
        id: event.id,
        source: "agent",
        content: event.payload.message as string,
        timestamp: event.timestamp,
      };
      return { ...newState, messages: [...newState.messages, msg] };
    }

    // ── UI state: todo list updated ──
    case "ui.state.todo_list_updated": {
      return {
        ...newState,
        todos: event.payload.todos as Todo[],
      };
    }

    // ── System result: error ──
    case "system.result.error": {
      const msg: ChatMessage = {
        id: event.id,
        source: "system",
        content: `Error: ${event.payload.message as string}`,
        timestamp: event.timestamp,
      };
      return { ...newState, messages: [...newState.messages, msg] };
    }

    default:
      return newState;
  }
}

// ── Replay: reconstruct state from event stream ──
export function replayEvents(events: EventEnvelope[]): UIProjection {
  return events.reduce(projectEvent, initialProjection);
}
