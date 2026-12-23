export interface VoiceCallResult {
  configured: boolean;
  providerCallId?: string;
  status: "QUEUED_WITH_PROVIDER" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface VoiceAdapter {
  isConfigured(): boolean;
  missing(): string[];
  initiateCall(input: {
    toE164: string;
    leadId: string;
    language: "en" | "te";
    contextSummary: string;
    customerName?: string;
    projectName?: string;
  }): Promise<VoiceCallResult>;
}

/**
 * Vapi outbound calling (https://docs.vapi.ai/api-reference/calls/create).
 * The assistant and phone number are set up in the Vapi dashboard; the assistant prompt can use
 * {{customer_name}}, {{language}}, {{project}} and {{context}}.
 */
export function createVoiceAdapter(config: {
  apiKey?: string;
  assistantId?: string;
  phoneNumberId?: string;
  baseUrl?: string;
}): VoiceAdapter {
  const required = {
    VOICE_API_KEY: config.apiKey?.trim() ?? "",
    VOICE_ASSISTANT_ID: config.assistantId?.trim() ?? "",
    VOICE_PHONE_NUMBER_ID: config.phoneNumberId?.trim() ?? "",
  };
  const missing = () => Object.entries(required).filter(([, v]) => !v).map(([k]) => k);
  const baseUrl = (config.baseUrl?.trim() || "https://api.vapi.ai").replace(/\/$/, "");

  return {
    isConfigured: () => missing().length === 0,
    missing,
    async initiateCall(input): Promise<VoiceCallResult> {
      if (missing().length > 0) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error: `Voice calling is not configured. Set ${missing().join(", ")}.`,
        };
      }
      try {
        const res = await fetch(`${baseUrl}/call`, {
          method: "POST",
          headers: { Authorization: `Bearer ${required.VOICE_API_KEY}`, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            assistantId: required.VOICE_ASSISTANT_ID,
            phoneNumberId: required.VOICE_PHONE_NUMBER_ID,
            customer: { number: input.toE164 },
            assistantOverrides: {
              variableValues: {
                customer_name: input.customerName ?? "",
                language: input.language === "te" ? "Telugu" : "English",
                project: input.projectName ?? "",
                context: input.contextSummary,
              },
            },
          }),
        });
        const text = await res.text();
        if (!res.ok) {
          return { configured: true, status: "FAILED", error: `Voice provider error (${res.status}): ${text.slice(0, 200)}` };
        }
        const data = JSON.parse(text) as { id?: string };
        if (!data.id) return { configured: true, status: "FAILED", error: "Voice provider returned no call id." };
        return { configured: true, status: "QUEUED_WITH_PROVIDER", providerCallId: data.id };
      } catch (err) {
        return { configured: true, status: "FAILED", error: err instanceof Error ? err.message : "Voice request failed" };
      }
    },
  };
}
