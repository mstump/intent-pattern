export async function sendMessage(content: string) {
  const res = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
  return res.json();
}

export async function resolveIntent(intentId: string, action: "approve" | "reject") {
  const res = await fetch("/api/intents/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ intentId, action }),
  });
  return res.json();
}
