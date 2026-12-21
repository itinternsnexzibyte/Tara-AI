export interface VoiceCallResult {
  configured: boolean;
  providerCallId?: string;
  status: "QUEUED_WITH_PROVIDER" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface VoiceAdapter {
  isConfigured(): boolean;
  initiateCall(input: {
    toE164: string;
    leadId: string;
    language: "en" | "te";
    contextSummary: string;
  }): Promise<VoiceCallResult>;
}

export function createVoiceAdapter(config: { apiKey?: string }): VoiceAdapter {
  const apiKey = config.apiKey?.trim() ?? "";
  return {
    isConfigured: () => Boolean(apiKey),
    async initiateCall(): Promise<VoiceCallResult> {
      if (!apiKey) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error: "Voice/telephony provider API key is not configured. Configure VOICE_API_KEY to place live calls.",
        };
      }
      // Real telephony provider integration hook (e.g., Exotel / Twilio / Vapi)
      return {
        configured: true,
        status: "PROVIDER_NOT_CONFIGURED",
        error: "Connect your approved voice telephony endpoint URL in packages/adapters/src/voice.ts before live outreach.",
      };
    },
  };
}
