import { publish } from "./event-bus.js";
import { createEvent } from "./session.js";
import { store } from "./store.js";
import type { IntentRecord, EventType } from "./schemas.js";

// ── Intent Router ──
// Converts approved intents into system execution events + UI state events.
// This layer: enforces safety, resolves IDs, loads data, and emits results.

export function routeApprovedIntent(intent: IntentRecord): void {
  const state = store.getState();

  switch (intent.intent) {
    case "add_todo": {
      const todo = state.addTodo(intent.payload.title as string);

      // System result
      const resultEvent = createEvent(
        "system.result.intent_executed",
        "system",
        {
          intentId: intent.id,
          intent: intent.intent,
          result: { todoId: todo.id, title: todo.title },
          message: `Added todo: "${todo.title}"`,
        }
      );
      publish(resultEvent);

      // UI state update
      emitTodoListUpdate();
      break;
    }

    case "complete_todo": {
      const todo = state.completeTodo(intent.payload.todoId as string);
      if (todo) {
        const resultEvent = createEvent(
          "system.result.intent_executed",
          "system",
          {
            intentId: intent.id,
            intent: intent.intent,
            result: { todoId: todo.id, title: todo.title },
            message: `Completed todo: "${todo.title}"`,
          }
        );
        publish(resultEvent);
        emitTodoListUpdate();
      }
      break;
    }

    case "uncomplete_todo": {
      const todo = state.uncompleteTodo(intent.payload.todoId as string);
      if (todo) {
        const resultEvent = createEvent(
          "system.result.intent_executed",
          "system",
          {
            intentId: intent.id,
            intent: intent.intent,
            result: { todoId: todo.id, title: todo.title },
            message: `Reopened todo: "${todo.title}"`,
          }
        );
        publish(resultEvent);
        emitTodoListUpdate();
      }
      break;
    }

    case "delete_todo": {
      const todo = state.deleteTodo(intent.payload.todoId as string);
      if (todo) {
        const resultEvent = createEvent(
          "system.result.intent_executed",
          "system",
          {
            intentId: intent.id,
            intent: intent.intent,
            result: { todoId: todo.id, title: todo.title },
            message: `Deleted todo: "${todo.title}"`,
          }
        );
        publish(resultEvent);
        emitTodoListUpdate();
      }
      break;
    }
  }
}

export function routeRejectedIntent(intent: IntentRecord): void {
  const resultEvent = createEvent(
    "system.result.intent_rejected",
    "system",
    {
      intentId: intent.id,
      intent: intent.intent,
      message: `Okay, I won't ${intent.description.toLowerCase()}.`,
    }
  );
  publish(resultEvent);
}

function emitTodoListUpdate(): void {
  const todos = store.getState().todos;
  const uiEvent = createEvent(
    "ui.state.todo_list_updated",
    "system",
    { todos }
  );
  publish(uiEvent);
}
