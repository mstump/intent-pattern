import { createStore } from "zustand/vanilla";
import { v4 as uuid } from "uuid";
import type { Todo, IntentRecord, IntentName, IntentStatus } from "./schemas.js";

export interface AppState {
  todos: Todo[];
  intents: IntentRecord[];

  // Domain actions
  addTodo: (title: string) => Todo;
  completeTodo: (todoId: string) => Todo | undefined;
  uncompleteTodo: (todoId: string) => Todo | undefined;
  deleteTodo: (todoId: string) => Todo | undefined;
  getTodo: (todoId: string) => Todo | undefined;

  // Intent tracking
  addIntent: (intent: IntentName, payload: Record<string, unknown>, description: string, eventId: string) => IntentRecord;
  updateIntentStatus: (intentId: string, status: IntentStatus) => IntentRecord | undefined;
  getIntent: (intentId: string) => IntentRecord | undefined;
}

export const store = createStore<AppState>((set, get) => ({
  todos: [],
  intents: [],

  addTodo: (title) => {
    const todo: Todo = {
      id: uuid(),
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({ todos: [...state.todos, todo] }));
    return todo;
  },

  completeTodo: (todoId) => {
    let updated: Todo | undefined;
    set((state) => ({
      todos: state.todos.map((t) => {
        if (t.id === todoId) {
          updated = { ...t, completed: true };
          return updated;
        }
        return t;
      }),
    }));
    return updated;
  },

  uncompleteTodo: (todoId) => {
    let updated: Todo | undefined;
    set((state) => ({
      todos: state.todos.map((t) => {
        if (t.id === todoId) {
          updated = { ...t, completed: false };
          return updated;
        }
        return t;
      }),
    }));
    return updated;
  },

  deleteTodo: (todoId) => {
    const todo = get().todos.find((t) => t.id === todoId);
    if (todo) {
      set((state) => ({ todos: state.todos.filter((t) => t.id !== todoId) }));
    }
    return todo;
  },

  getTodo: (todoId) => {
    return get().todos.find((t) => t.id === todoId);
  },

  addIntent: (intent, payload, description, eventId) => {
    const record: IntentRecord = {
      id: uuid(),
      intent,
      payload,
      description,
      status: "pending",
      eventId,
      createdAt: Date.now(),
    };
    set((state) => ({ intents: [...state.intents, record] }));
    return record;
  },

  updateIntentStatus: (intentId, status) => {
    let updated: IntentRecord | undefined;
    set((state) => ({
      intents: state.intents.map((i) => {
        if (i.id === intentId) {
          updated = { ...i, status };
          return updated;
        }
        return i;
      }),
    }));
    return updated;
  },

  getIntent: (intentId) => {
    return get().intents.find((i) => i.id === intentId);
  },
}));
