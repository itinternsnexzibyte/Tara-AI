import React, { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@tara/ui";
import { apiFetch } from "../lib/api.js";

interface ChatMessage {
  id: string;
  sender: "TARA" | "CUSTOMER" | "STAFF";
  content: string;
}

interface ChatResponse {
  sessionId: string;
  reply: string;
  language: "en" | "te";
  handedOff: boolean;
  staffHandling?: boolean;
  optedOut: boolean;
  suggestedReplies: string[];
}

/** Random enough that nobody can guess another visitor's chat. Works on plain http too, unlike crypto.randomUUID. */
function newSessionId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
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
  const [sessionId] = useState(newSessionId);
  const [started, setStarted] = useState(false);
  const [staff, setStaff] = useState(false);
  const { data: agent } = useQuery({
    queryKey: ["public-ai-agent"],
    queryFn: () => apiFetch<{ agentName: string; languages: string[]; welcomeEn: string; welcomeTe: string }>("/api/public/ai-agent"),
    staleTime: 5 * 60_000,
  });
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
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const welcome = (language === "te" ? agent?.welcomeTe : agent?.welcomeEn) ?? "Hello! I am Tara, an AI assistant. Which location, property type and budget suits you?";
  const shown: ChatMessage[] = [{ id: "welcome", sender: "TARA", content: projectName ? `${welcome}\n\n${projectName}` : welcome }, ...messages];

  // Replies typed by a person arrive between the visitor's own messages
  useEffect(() => {
    if (!started) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      apiFetch<{ staffHandling: boolean; items: Array<{ id: string; content: string }> }>(`/api/chat/sessions/${sessionId}/messages`)
        .then((r) => {
          setStaff(r.staffHandling);
          setMessages((prev) => {
            const fresh = r.items.filter((i) => !prev.some((m) => m.id === i.id));
            return fresh.length ? [...prev, ...fresh.map((i) => ({ id: i.id, sender: "STAFF" as const, content: i.content }))] : prev;
          });
        })
        .catch(() => {}); // The next round tries again
    }, 5000);
    return () => clearInterval(timer);
  }, [started, sessionId]);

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
      setStarted(true);
      setStaff(Boolean(res.staffHandling));
      if (res.reply) setMessages((prev) => [...prev, { id: `t_${Date.now()}`, sender: "TARA", content: res.reply }]);
      setSuggestions(res.suggestedReplies);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Tara right now.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[min(560px,calc(100dvh-8rem))] flex-col overflow-hidden rounded-[14px] border border-[#D5DDD9] bg-white">
      {/* Minimalist Dark Header */}
      <div className="flex items-center justify-between bg-[#101014] px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4169E1] text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[16px] font-bold leading-5">{agent?.agentName ?? "Tara"}</p>
            <p className="text-[12px] text-[#D0D1DB]/80">{staff ? "A person from our team is answering" : "AI assistant"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-[8px] border border-white/20 p-0.5 text-[12px]">
            <button
              type="button"
  aria-pressed={language === "en"}
              onClick={() => setLanguage("en")}
              className={`rounded-[6px] px-2.5 py-1 font-medium transition-colors ${
                language === "en" ? "bg-white text-[#101014]" : "text-white/80 hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={language === "te"}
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
        {shown.map((m) => (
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
              {m.sender === "STAFF" && <p className="text-[12px] font-bold">Our team</p>}
              <p className="whitespace-pre-wrap break-words">{m.content}</p>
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

      <p className="border-t border-[#D5DDD9] px-4 pt-2 text-[12px] leading-4 text-[#52635F]">
        If you share your number, you agree that we may call or message you about your enquiry. Say &ldquo;stop&rdquo; at any time.
      </p>

      {/* Composer */}
      <form
        className="flex items-center gap-2 bg-white p-3"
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
