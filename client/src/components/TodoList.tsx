import type { Todo } from "../types";

interface Props {
  todos: Todo[];
}

export function TodoList({ todos }: Props) {
  return (
    <div className="todo-list">
      <h2>TODO List</h2>
      {todos.length === 0 ? (
        <p className="empty-state">No todos yet. Ask the agent to add some!</p>
      ) : (
        <ul>
          {todos.map((todo, i) => (
            <li key={todo.id} className={todo.completed ? "completed" : ""}>
              <span className="todo-index">#{i + 1}</span>
              <span className="todo-title">{todo.title}</span>
              {todo.completed && <span className="todo-badge">Done</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
