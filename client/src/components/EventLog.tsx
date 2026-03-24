import { useState } from "react";
import type { EventEnvelope } from "../types";

interface Props {
  events: EventEnvelope[];
}

export function EventLog({ events }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const recentEvents = events.slice(-20).reverse();

  const toggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="event-log">
      <h2>Event Stream</h2>
      {recentEvents.length === 0 ? (
        <p className="empty-state">No events yet.</p>
      ) : (
        <ul>
          {recentEvents.map((event) => {
            const isExpanded = expandedId === event.id;
            return (
              <li
                key={event.id}
                className={`event-item source-${event.source}${isExpanded ? " expanded" : ""}`}
                onClick={() => toggle(event.id)}
              >
                <div className="event-type">{event.type}</div>
                <div className="event-meta">
                  <span className={`event-source source-${event.source}`}>{event.source}</span>
                  <span className="event-time">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                {isExpanded && (
                  <div className="event-detail">
                    <div className="event-detail-row">
                      <span className="event-detail-label">id</span>
                      <span className="event-detail-value">{event.id}</span>
                    </div>
                    <div className="event-detail-row">
                      <span className="event-detail-label">session</span>
                      <span className="event-detail-value">{event.session.slice(0, 8)}...</span>
                    </div>
                    <div className="event-detail-row">
                      <span className="event-detail-label">version</span>
                      <span className="event-detail-value">{event.version}</span>
                    </div>
                    {event.policy && (
                      <div className="event-detail-row">
                        <span className="event-detail-label">policy</span>
                        <span className="event-detail-value">
                          {event.policy.requiresApproval ? "approval required" : "auto-execute"}
                        </span>
                      </div>
                    )}
                    <div className="event-detail-payload">
                      <span className="event-detail-label">payload</span>
                      <pre className="event-detail-json">
                        {JSON.stringify(event.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
