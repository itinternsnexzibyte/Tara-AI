export interface WhatsAppSendResult {
  configured: boolean;
  provider?: "twilio" | "meta";
  providerMessageId?: string;
  status: "SENT" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface WhatsAppTemplate {
  /** Twilio Content SID (HX...) or the approved Meta template name. */
  id: string;
  language: "en" | "te";
  /** Body parameters in template order. */
  parameters: string[];
}

export interface WhatsAppAdapter {
  isConfigured(): boolean;
  isSmsConfigured(): boolean;
  providerName(): "twilio" | "meta" | "none";
  /** Free-form text. WhatsApp only delivers it within 24 hours of the customer's last message. */
  sendText(toE164: string, body: string): Promise<WhatsAppSendResult>;
  /** Pre-approved template; required to start a conversation. */
  sendTemplate(toE164: string, template: WhatsAppTemplate): Promise<WhatsAppSendResult>;
  sendSms(toE164: string, body: string): Promise<WhatsAppSendResult>;
}

export function createWhatsAppAdapter(config: {
  token?: string;
  phoneId?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioWhatsAppFrom?: string;
  twilioSmsFrom?: string;
  /** Public URL that Twilio posts delivery updates to. */
  statusCallbackUrl?: string;
}): WhatsAppAdapter {
  const token = config.token?.trim() ?? "";
  const phoneId = config.phoneId?.trim() ?? "";
  const sid = config.twilioAccountSid?.trim() ?? "";
  const authToken = config.twilioAuthToken?.trim() ?? "";
  const waFrom = config.twilioWhatsAppFrom?.trim() ?? "";
  const smsFrom = config.twilioSmsFrom?.trim() ?? "";

  const hasTwilio = Boolean(sid && authToken && waFrom);
  const hasSms = Boolean(sid && authToken && smsFrom);
  const hasMeta = Boolean(token && phoneId);
  const wa = (n: string) => (n.startsWith("whatsapp:") ? n : `whatsapp:${n}`);

  async function twilioSend(fields: Record<string, string>): Promise<WhatsAppSendResult> {
    try {
      const form = new URLSearchParams(fields);
      if (config.statusCallbackUrl) form.set("StatusCallback", config.statusCallbackUrl);
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          signal: AbortSignal.timeout(15_000),
          body: form.toString(),
        }
      );
      const text = await res.text();
      if (!res.ok) {
        return { configured: true, provider: "twilio", status: "FAILED", error: `Twilio error (${res.status}): ${text.slice(0, 240)}` };
      }
      const data = JSON.parse(text) as { sid?: string };
      return { configured: true, provider: "twilio", status: "SENT", providerMessageId: data.sid };
    } catch (err) {
      return { configured: true, provider: "twilio", status: "FAILED", error: err instanceof Error ? err.message : "Twilio request failed" };
    }
  }

  async function metaSend(toE164: string, message: Record<string, unknown>): Promise<WhatsAppSendResult> {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ messaging_product: "whatsapp", to: toE164.replace(/^\+/, ""), ...message }),
      });
      const text = await res.text();
      if (!res.ok) return { configured: true, provider: "meta", status: "FAILED", error: text.slice(0, 240) };
      const data = JSON.parse(text) as { messages?: Array<{ id?: string }> };
      return { configured: true, provider: "meta", status: "SENT", providerMessageId: data.messages?.[0]?.id };
    } catch (err) {
      return { configured: true, provider: "meta", status: "FAILED", error: err instanceof Error ? err.message : "WhatsApp request failed" };
    }
  }

  const notConfigured: WhatsAppSendResult = {
    configured: false,
    status: "PROVIDER_NOT_CONFIGURED",
    error:
      "WhatsApp is not configured. Set the Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM) or Meta Cloud API (WHATSAPP_TOKEN, WHATSAPP_PHONE_ID) credentials.",
  };

  return {
    isConfigured: () => hasTwilio || hasMeta,
    isSmsConfigured: () => hasSms,
    providerName: () => (hasTwilio ? "twilio" : hasMeta ? "meta" : "none"),
    async sendText(toE164, body) {
      if (hasTwilio) return twilioSend({ To: wa(toE164), From: wa(waFrom), Body: body });
      if (hasMeta) return metaSend(toE164, { type: "text", text: { body } });
      return notConfigured;
    },
    async sendTemplate(toE164, template) {
      if (hasTwilio) {
        return twilioSend({
          To: wa(toE164),
          From: wa(waFrom),
          ContentSid: template.id,
          ContentVariables: JSON.stringify(Object.fromEntries(template.parameters.map((p, i) => [String(i + 1), p]))),
        });
      }
      if (hasMeta) {
        return metaSend(toE164, {
          type: "template",
          template: {
            name: template.id,
            language: { code: template.language },
            ...(template.parameters.length > 0
              ? { components: [{ type: "body", parameters: template.parameters.map((text) => ({ type: "text", text })) }] }
              : {}),
          },
        });
      }
      return notConfigured;
    },
    async sendSms(toE164, body) {
      if (!hasSms) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error: "SMS is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_SMS_FROM.",
        };
      }
      return twilioSend({ To: toE164, From: smsFrom, Body: body });
    },
  };
}
