import { ChatWindow } from "./components/ChatWindow";
import { TodoList } from "./components/TodoList";
import { EventLog } from "./components/EventLog";
import { useEventStream } from "./useEventStream";
import "./App.css";

function App() {
  const projection = useEventStream();

  return (
    <div className="app">
      <header className="app-header">
        <h1>Agent UI Protocol Demo</h1>
        <p>
          Agent emits <strong>intents</strong>, never UI commands.
          The UI is a <strong>materialized projection</strong> of events.
          Humans remain the <strong>approval authority</strong>.
        </p>
        {projection.session && (
          <div className="session-badge">
            Session: {projection.session.slice(0, 8)}...
            {" | "}
            {projection.events.length} events
          </div>
        )}
      </header>
      <div className="app-layout">
        <ChatWindow messages={projection.messages} intents={projection.intents} />
        <div className="sidebar">
          <TodoList todos={projection.todos} />
          <EventLog events={projection.events} />
        </div>
      </div>
    </div>
  );
}

export default App;
