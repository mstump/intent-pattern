import type { IntentRecord } from "../types";
import { resolveIntent } from "../api";

interface Props {
  intent: IntentRecord;
}

export function IntentCard({ intent }: Props) {
  const isPending = intent.status === "pending";

  return (
    <div className={`intent-card intent-${intent.status}`}>
      <div className="intent-type">{intent.intent.replace(/_/g, " ")}</div>
      <div className="intent-description">{intent.description}</div>
      {isPending && (
        <div className="intent-actions">
          <button
            className="btn-approve"
            onClick={() => resolveIntent(intent.id, "approve")}
          >
            Approve
          </button>
          <button
            className="btn-reject"
            onClick={() => resolveIntent(intent.id, "reject")}
          >
            Reject
          </button>
        </div>
      )}
      {!isPending && (
        <div className={`intent-status-badge status-${intent.status}`}>
          {intent.status}
        </div>
      )}
    </div>
  );
}
