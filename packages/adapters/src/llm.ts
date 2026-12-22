export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmCompletionResult {
  content: string;
  provider: "openai-compatible" | "deterministic-grounded";
  model: string;
}

export interface LlmAdapter {
  isConfigured(): boolean;
  complete(messages: LlmMessage[]): Promise<LlmCompletionResult>;
  embed(text: string): Promise<number[] | null>;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    magA += a[i]! * a[i]!;
    magB += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export function createLlmAdapter(config: {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  embeddingModel?: string;
}): LlmAdapter {
  const apiKey = config.apiKey?.trim() ?? "";
  const isGeminiKey = apiKey.startsWith("AIza");
  const isAnthropicKey = apiKey.startsWith("sk-ant-");
  const rawBaseUrl = config.baseUrl?.trim() || "";
  const baseUrl = (
    rawBaseUrl && rawBaseUrl !== "https://api.openai.com/v1"
      ? rawBaseUrl
      : isGeminiKey
        ? "https://generativelanguage.googleapis.com/v1beta/openai"
        : isAnthropicKey
          ? "https://api.anthropic.com/v1"
          : "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  const model =
    config.model?.trim() && !( (isGeminiKey || isAnthropicKey) && config.model?.trim() === "gpt-4o-mini" )
      ? config.model.trim()
      : isGeminiKey
        ? "gemini-2.0-flash"
        : isAnthropicKey
          ? "claude-3-5-sonnet-latest"
          : "gpt-4o-mini";
  const embeddingModel = config.embeddingModel?.trim() || "text-embedding-3-small";

  return {
    isConfigured: () => Boolean(apiKey),
    async embed(text: string): Promise<number[] | null> {
      if (!apiKey || isAnthropicKey) return null;
      const res = await fetch(`${baseUrl}/embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: embeddingModel, input: text.slice(0, 8000) }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
      return data.data?.[0]?.embedding ?? null;
    },
    async complete(messages: LlmMessage[]): Promise<LlmCompletionResult> {
      if (!apiKey) {
        throw new Error("LLM_API_KEY is not configured");
      }

      if (isAnthropicKey) {
        const systemMsg = messages
          .filter((m) => m.role === "system")
          .map((m) => m.content)
          .join("\n\n");
        const chatMsgs = messages
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
        const res = await fetch(`${baseUrl}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            model,
            max_tokens: 400,
            temperature: 0.2,
            ...(systemMsg ? { system: systemMsg } : {}),
            messages: chatMsgs,
          }),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Anthropic error (${res.status}): ${text.slice(0, 200)}`);
        }
        const data = (await res.json()) as {
          content?: Array<{ type?: string; text?: string }>;
        };
        const content = data.content?.find((c) => c.type === "text")?.text?.trim();
        if (!content) throw new Error("Anthropic returned empty response");
        return { content, provider: "openai-compatible", model };
      }

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 400,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`LLM provider error (${res.status}): ${text.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error("LLM provider returned empty response");
      }
      return { content, provider: "openai-compatible", model };
    },
  };
}
