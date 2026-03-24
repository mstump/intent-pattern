import { v4 as uuid } from "uuid";
import type { EventEnvelope, EventType, EventPolicy } from "./schemas.js";

export interface Session {
  id: string;
  eventStream: EventEnvelope[];
  createdAt: number;
}

let activeSession: Session = {
  id: uuid(),
  eventStream: [],
  createdAt: Date.now(),
};

export function getSession(): Session {
  return activeSession;
}

export function resetSession(): Session {
  activeSession = {
    id: uuid(),
    eventStream: [],
    createdAt: Date.now(),
  };
  return activeSession;
}

export function createEvent(
  type: EventType,
  source: "agent" | "user" | "system",
  payload: Record<string, unknown>,
  policy?: EventPolicy
): EventEnvelope {
  const event: EventEnvelope = {
    id: uuid(),
    type,
    version: 1,
    session: activeSession.id,
    source,
    payload,
    policy,
    timestamp: Date.now(),
  };
  activeSession.eventStream.push(event);
  return event;
}

export function getEventStream(): EventEnvelope[] {
  return activeSession.eventStream;
}
