import { store } from "./store.js";
import { publish } from "./event-bus.js";
import { createEvent } from "./session.js";
import { validateIntent, checkPermissions, resolvePolicy } from "./safety.js";
import { processWithLLM } from "./llm-agent.js";
import type { EventType, IntentName } from "./schemas.js";

export async function processUserMessage(content: string): Promise<void> {
  try {
    const result = await processWithLLM(content);

    // Emit each intent through the safety gates
    for (const emitted of result.intents) {
      emitIntentThroughGates(emitted.intent, emitted.params, emitted.description);
    }

    // Emit the agent's text response (if any)
    if (result.message) {
      emitAgentMessage(result.message);
    } else if (result.intents.length === 0) {
      emitAgentMessage("I'm not sure how to help with that. Try asking me to add, complete, or delete a todo.");
    }
  } catch (err) {
    console.error("LLM agent error:", err);
    emitAgentMessage(
      "I encountered an error processing your request. Please make sure an API key is configured (ANTHROPIC_API_KEY or OPENAI_API_KEY)."
    );
  }
}

// ── Emit an intent through all 3 safety gates ──

function emitIntentThroughGates(
  intentName: IntentName,
  params: Record<string, unknown>,
  description: string
): void {
  const state = store.getState();

  // Safety Gate 1: Schema validation
  const validation = validateIntent(intentName, params);
  if (!validation.valid) {
    emitAgentMessage(`I couldn't process that: ${validation.error}`);
    return;
  }

  // Safety Gate 2: Permission check
  const permission = checkPermissions({
    intent: validation.intent,
    params: validation.params,
    todoCount: state.todos.length,
  });
  if (!permission.allowed) {
    emitAgentMessage(`I can't do that: ${permission.reason}`);
    return;
  }

  // Safety Gate 3: UI policy
  const policy = resolvePolicy(validation.intent);

  // Emit the agent intent event
  const intentEventType = `agent.intent.${validation.intent}` as EventType;
  const intentEvent = createEvent(
    intentEventType,
    "agent",
    {
      intent: validation.intent,
      params: validation.params,
      description,
    },
    policy
  );

  // Track the intent in the store
  const intentRecord = state.addIntent(
    validation.intent,
    validation.params,
    description,
    intentEvent.id
  );

  // Publish the agent intent event
  publish(intentEvent);

  if (policy.requiresApproval) {
    // Emit approval-required UI state
    const approvalEvent = createEvent(
      "ui.state.approval_required",
      "system",
      {
        intentId: intentRecord.id,
        intentEventId: intentEvent.id,
        intent: validation.intent,
        description,
        params: validation.params,
      }
    );
    publish(approvalEvent);

    emitAgentMessage(
      `I'd like to: **${description}**\n\nPlease approve or reject this action.`,
      intentRecord.id
    );
  }
}

function emitAgentMessage(content: string, intentId?: string): void {
  const event = createEvent("agent.message", "agent", {
    content,
    intentId,
  });
  publish(event);
}
