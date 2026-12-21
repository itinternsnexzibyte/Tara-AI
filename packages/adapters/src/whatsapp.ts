export interface WhatsAppSendResult {
  configured: boolean;
  providerMessageId?: string;
  status: "SENT" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface WhatsAppAdapter {
  isConfigured(): boolean;
  sendText(toE164: string, body: string): Promise<WhatsAppSendResult>;
}

export function createWhatsAppAdapter(config: {
  token?: string;
  phoneId?: string;
}): WhatsAppAdapter {
  const token = config.token?.trim() ?? "";
  const phoneId = config.phoneId?.trim() ?? "";

  return {
    isConfigured: () => Boolean(token && phoneId),
    async sendText(toE164: string, body: string): Promise<WhatsAppSendResult> {
      if (!token || !phoneId) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error: "WhatsApp Business Cloud API credentials are not configured in environment.",
        };
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: toE164.replace(/^\+/, ""),
            type: "text",
            text: { body },
          }),
        }
      );
      if (!res.ok) {
        const err = await res.text();
        return { configured: true, status: "FAILED", error: err.slice(0, 240) };
      }
      const data = (await res.json()) as { messages?: Array<{ id?: string }> };
      return {
        configured: true,
        status: "SENT",
        providerMessageId: data.messages?.[0]?.id,
      };
    },
  };
}
