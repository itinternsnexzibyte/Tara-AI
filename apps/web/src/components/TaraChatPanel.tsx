import React, { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X } from "lucide-react";
import { Button } from "@tara/ui";
import { apiFetch } from "../lib/api.js";

interface ChatMessage {
  id: string;
  sender: "TARA" | "CUSTOMER";
  content: string;
}

interface ChatResponse {
  sessionId: string;
  reply: string;
  language: "en" | "te";
  handedOff: boolean;
  optedOut: boolean;
  suggestedReplies: string[];
}

export function TaraChatPanel({
  projectId,
  projectName,
  onClose,
}: {
  projectId?: string;
  projectName?: string;
  onClose?: () => void;
}) {
  const [sessionId] = useState(() => `web_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const [language, setLanguage] = useState<"en" | "te">("en");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([
    "3 BHK, around ₹80 lakh",
    "What are the approvals?",
    "Saturday",
    "Sunday",
  ]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "TARA",
      content: projectName
        ? `Hello! I am TARA AI, an AI assistant for Hyderabad Properties. Ask me about ${projectName} pricing, approvals, or which configuration suits you.`
        : "Hello! I am TARA AI, an AI assistant for Hyderabad Properties. Which location, property type, or budget suits you?",
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput("");
    setSending(true);
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, sender: "CUSTOMER", content: trimmed }]);

    try {
      const res = await apiFetch<ChatResponse>(`/api/chat/sessions/${sessionId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: trimmed, projectId, language }),
      });
      setMessages((prev) => [
        ...prev,
        { id: `t_${Date.now()}`, sender: "TARA", content: res.reply },
      ]);
      if (res.suggestedReplies.length > 0) {
        setSuggestions(res.suggestedReplies);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Tara right now.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-[14px] border border-[#D5DDD9] bg-white">
      {/* Minimalist Dark Header */}
      <div className="flex items-center justify-between bg-[#101014] px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4169E1] text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[16px] font-bold leading-5">TARA AI</p>
            <p className="text-[12px] text-[#D0D1DB]/80">AI assistant • Live inventory</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-[8px] border border-white/20 p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`rounded-[6px] px-2.5 py-1 font-medium transition-colors ${
                language === "en" ? "bg-white text-[#101014]" : "text-white/80 hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage("te")}
              className={`font-telugu rounded-[6px] px-2.5 py-1 font-medium transition-colors ${
                language === "te" ? "bg-white text-[#101014]" : "text-white/80 hover:text-white"
              }`}
            >
              తెలుగు
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close TARA AI"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[#D0D1DB] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Message list */}
      <div
        ref={listRef}
        className="flex-1 space-y-3 overflow-y-auto bg-[#F6F7F4]/50 p-4"
        aria-live="polite"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.sender === "CUSTOMER" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-[14px] px-4 py-2.5 text-[14px] leading-6 ${
                m.sender === "CUSTOMER"
                  ? "bg-[#4169E1] text-white"
                  : "bg-[#E6E6E6] text-[#101014]"
              } ${language === "te" ? "font-telugu" : ""}`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {error && (
          <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#B23A32]">
            {error}
          </p>
        )}
      </div>

      {/* Quick reply pills */}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-[#D5DDD9] bg-white px-4 py-2.5">
          {suggestions.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(chip)}
              className="rounded-full border border-[#0F4C45]/40 bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#0F4C45] transition-colors hover:bg-[#DDE8E2]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        className="flex items-center gap-2 border-t border-[#D5DDD9] bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
      >
        <label htmlFor={`tara-chat-input-${sessionId}`} className="sr-only">
          Type a message to Tara
        </label>
        <input
          id={`tara-chat-input-${sessionId}`}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={language === "te" ? "మీ సందేశం టైప్ చేయండి..." : "Type a message..."}
          className="h-11 flex-1 rounded-[8px] border border-[#D5DDD9] bg-white px-3.5 text-[14px] text-[#17211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
        />
        <Button type="submit" size="md" loading={sending} rightIcon={<Send className="h-4 w-4" />}>
          Send
        </Button>
      </form>
    </div>
  );
}
