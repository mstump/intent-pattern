import type { Response } from "express";
import type { EventEnvelope } from "./schemas.js";

type EventHandler = (event: EventEnvelope) => void;

const sseClients = new Set<Response>();
const handlers: EventHandler[] = [];

// ── SSE client management ──

export function addSSEClient(res: Response) {
  sseClients.add(res);
  res.on("close", () => sseClients.delete(res));
}

// ── Event bus ──

export function onEvent(handler: EventHandler) {
  handlers.push(handler);
  return () => {
    const idx = handlers.indexOf(handler);
    if (idx >= 0) handlers.splice(idx, 1);
  };
}

export function publish(event: EventEnvelope) {
  // Broadcast to SSE clients
  const ssePayload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of sseClients) {
    client.write(ssePayload);
  }

  // Notify internal handlers
  for (const handler of handlers) {
    handler(event);
  }
}
