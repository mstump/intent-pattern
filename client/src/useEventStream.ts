import { useEffect, useReducer, useRef } from "react";
import type { EventEnvelope, UIProjection } from "./types";
import { initialProjection, projectEvent } from "./projection";

// All event types the client listens for
const EVENT_TYPES = [
  "user.action.send_message",
  "agent.message",
  "agent.intent.add_todo",
  "agent.intent.complete_todo",
  "agent.intent.delete_todo",
  "agent.intent.uncomplete_todo",
  "ui.state.approval_required",
  "ui.state.intent_resolved",
  "ui.state.todo_list_updated",
  "system.result.intent_executed",
  "system.result.intent_rejected",
  "system.result.error",
  "system.replay_complete",
  "user.action.approve",
  "user.action.reject",
] as const;

function reducer(state: UIProjection, action: { type: "event"; event: EventEnvelope } | { type: "replay_complete" }): UIProjection {
  switch (action.type) {
    case "event":
      return projectEvent(state, action.event);
    case "replay_complete":
      return { ...state, replayComplete: true };
    default:
      return state;
  }
}

export function useEventStream(): UIProjection {
  const [state, dispatch] = useReducer(reducer, initialProjection);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const es = new EventSource("/api/events");

    for (const eventType of EVENT_TYPES) {
      if (eventType === "system.replay_complete") {
        es.addEventListener(eventType, () => {
          dispatch({ type: "replay_complete" });
        });
      } else {
        es.addEventListener(eventType, (e) => {
          const event: EventEnvelope = JSON.parse(e.data);
          dispatch({ type: "event", event });
        });
      }
    }

    return () => es.close();
  }, []);

  return state;
}
