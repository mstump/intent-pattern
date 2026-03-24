import { useState, useRef, useEffect } from "react";
import type { ChatMessage, IntentRecord } from "../types";
import { sendMessage } from "../api";
import { IntentCard } from "./IntentCard";

interface Props {
  messages: ChatMessage[];
  intents: IntentRecord[];
}

export function ChatWindow({ messages, intents }: Props) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    await sendMessage(text);
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getIntentForMessage = (msg: ChatMessage): IntentRecord | undefined => {
    if (!msg.intentId) return undefined;
    return intents.find((i) => i.id === msg.intentId);
  };

  return (
    <div className="chat-window">
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-state">
            Start a conversation! Try: "Add a todo to buy groceries"
          </div>
        )}
        {messages.map((msg) => {
          const intent = getIntentForMessage(msg);
          return (
            <div key={msg.id} className={`chat-message ${msg.source === "user" ? "user" : "agent"}`}>
              <div className="message-role">
                {msg.source === "user" ? "You" : msg.source === "system" ? "System" : "Agent"}
              </div>
              <div className="message-content">{msg.content}</div>
              {intent && <IntentCard intent={intent} />}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-container">
        <input
          type="text"
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Tell the agent what to do..."
          disabled={sending}
        />
        <button
          className="btn-send"
          onClick={handleSend}
          disabled={!input.trim() || sending}
        >
          Send
        </button>
      </div>
    </div>
  );
}
