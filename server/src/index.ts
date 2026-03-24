import express from "express";
import cors from "cors";
import { store } from "./store.js";
import { addSSEClient, publish } from "./event-bus.js";
import { createEvent, getSession, getEventStream } from "./session.js";
import { processUserMessage } from "./agent.js";
import { routeApprovedIntent, routeRejectedIntent } from "./intent-router.js";
import { SendMessageRequest, ResolveIntentRequest } from "./schemas.js";
import { getLLMConfig } from "./llm-agent.js";

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// ── SSE endpoint ──
// On connect, replay the full event stream so the client can reconstruct state.
app.get("/api/events", (_req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  // Replay event stream for session reconstruction
  const events = getEventStream();
  for (const event of events) {
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  }

  // Signal replay complete
  res.write(`event: system.replay_complete\ndata: ${JSON.stringify({ session: getSession().id, eventCount: events.length })}\n\n`);

  addSSEClient(res);
});

// ── Send a chat message ──
app.post("/api/messages", (req, res) => {
  const parsed = SendMessageRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  // Emit user message event
  const userEvent = createEvent(
    "user.action.send_message",
    "user",
    { content: parsed.data.content }
  );
  publish(userEvent);

  // Process with agent (slight delay for UX)
  setTimeout(() => {
    processUserMessage(parsed.data.content).catch((err) => {
      console.error("Agent processing error:", err);
    });
  }, 300);

  res.json({ ok: true, eventId: userEvent.id });
});

// ── Approve or reject an intent ──
app.post("/api/intents/resolve", (req, res) => {
  const parsed = ResolveIntentRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { intentId, action } = parsed.data;
  const state = store.getState();
  const intent = state.getIntent(intentId);

  if (!intent) {
    res.status(404).json({ error: "Intent not found" });
    return;
  }

  if (intent.status !== "pending") {
    res.status(400).json({ error: "Intent already resolved" });
    return;
  }

  // Emit user action event
  const userActionType = action === "approve" ? "user.action.approve" as const : "user.action.reject" as const;
  const userEvent = createEvent(userActionType, "user", { intentId });
  publish(userEvent);

  // Update intent status
  const newStatus = action === "approve" ? "approved" as const : "rejected" as const;
  const updated = state.updateIntentStatus(intentId, newStatus);

  if (updated) {
    // Emit UI state transition
    const resolvedEvent = createEvent(
      "ui.state.intent_resolved",
      "system",
      { intentId, status: newStatus, intent: updated.intent }
    );
    publish(resolvedEvent);

    // Route through intent router
    if (action === "approve") {
      routeApprovedIntent(updated);
    } else {
      routeRejectedIntent(updated);
    }
  }

  res.json({ ok: true, intentId, status: newStatus });
});

// ── Get session info ──
app.get("/api/session", (_req, res) => {
  const session = getSession();
  res.json({
    sessionId: session.id,
    eventCount: session.eventStream.length,
    createdAt: session.createdAt,
  });
});

app.listen(PORT, () => {
  const config = getLLMConfig();
  console.log(`Server running on http://localhost:${PORT}`);
  if (!config) {
    console.warn("WARNING: No API key configured. Set ANTHROPIC_API_KEY or OPENAI_API_KEY.");
  } else {
    console.log(`Agent: ${config.provider} (model: ${config.model})`);
  }
});
