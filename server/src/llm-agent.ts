import { generateText, tool } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { store } from "./store.js";
import { IntentName } from "./schemas.js";
import type { IntentName as IntentNameType } from "./schemas.js";

// ── Provider configuration ──

export type LLMProvider = "openai" | "anthropic";

interface LLMConfig {
  provider: LLMProvider;
  model: string;
}

export function getLLMConfig(): LLMConfig | null {
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      model: process.env.LLM_MODEL || "claude-sonnet-4-20250514",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      model: process.env.LLM_MODEL || "gpt-4o",
    };
  }
  return null;
}

function getModel(config: LLMConfig) {
  switch (config.provider) {
    case "anthropic": {
      const anthropic = createAnthropic();
      return anthropic(config.model);
    }
    case "openai": {
      const openai = createOpenAI();
      return openai(config.model);
    }
  }
}

// ── System prompt ──

function buildSystemPrompt(): string {
  const todos = store.getState().todos;
  const todoList =
    todos.length === 0
      ? "The TODO list is currently empty."
      : "Current TODO list:\n" +
        todos
          .map(
            (t, i) =>
              `  ${i + 1}. [${t.completed ? "x" : " "}] "${t.title}" (id: ${t.id})`
          )
          .join("\n");

  return `You are a TODO list assistant. You help users manage their TODO list by emitting structured intents.

## Rules

- You MUST use the emit_intent tool to perform any action that modifies the TODO list.
- You may call emit_intent multiple times in a single response if the user asks for multiple actions.
- For read-only requests (like "show my todos"), respond with a text message — do NOT emit an intent.
- Always be concise and helpful.
- When referring to todos, use their title, not their ID.

## Available Intents

| Intent Name      | Params                        | Description                |
|------------------|-------------------------------|----------------------------|
| add_todo         | { title: string }             | Add a new todo item        |
| complete_todo    | { todoId: string (uuid) }     | Mark a todo as complete    |
| uncomplete_todo  | { todoId: string (uuid) }     | Reopen a completed todo    |
| delete_todo      | { todoId: string (uuid) }     | Delete a todo permanently  |

These are the ONLY intents you can emit. Do not invent new ones.

## Current State

${todoList}

## Behavior

When the user asks you to do something:
1. Determine which intent(s) to emit.
2. Call the emit_intent tool with the intent name, params, and a short human-readable description.
3. After calling the tool, respond with a brief message explaining what you proposed.

When the user asks to see their todos, just describe them in text. No intent needed.
`;
}

// ── Tool schema ──

const emitIntentParams = z.object({
  intent: IntentName.describe("The intent type to emit"),
  params: z
    .record(z.unknown())
    .describe("Parameters for the intent (must match the intent schema)"),
  description: z
    .string()
    .describe(
      "A short, human-readable description of what this intent will do"
    ),
});

// ── LLM-powered intent extraction ──

export interface LLMResult {
  message: string;
  intents: Array<{
    intent: IntentNameType;
    params: Record<string, unknown>;
    description: string;
  }>;
}

export async function processWithLLM(
  userMessage: string
): Promise<LLMResult> {
  const config = getLLMConfig();
  if (!config) {
    throw new Error("No LLM provider configured");
  }

  const model = getModel(config);
  const emittedIntents: LLMResult["intents"] = [];

  const result = await generateText({
    model,
    system: buildSystemPrompt(),
    prompt: userMessage,
    tools: {
      emit_intent: tool({
        description:
          "Emit a structured intent to modify the TODO list. The intent will be presented to the user for approval before execution.",
        inputSchema: emitIntentParams,
      }),
    },
  });

  // Extract tool calls from the result
  for (const step of result.steps) {
    for (const toolCall of step.toolCalls) {
      if (toolCall.toolName === "emit_intent") {
        const input = toolCall.input as z.infer<typeof emitIntentParams>;
        emittedIntents.push({
          intent: input.intent,
          params: input.params,
          description: input.description,
        });
      }
    }
  }

  return {
    message: result.text || "",
    intents: emittedIntents,
  };
}
