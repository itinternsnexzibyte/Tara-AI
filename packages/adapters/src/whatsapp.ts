export interface WhatsAppSendResult {
  configured: boolean;
  provider?: "twilio" | "meta";
  providerMessageId?: string;
  status: "SENT" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface WhatsAppAdapter {
  isConfigured(): boolean;
  providerName(): "twilio" | "meta" | "none";
  sendText(toE164: string, body: string, options?: { contentSid?: string }): Promise<WhatsAppSendResult>;
  sendSms(toE164: string, body: string): Promise<WhatsAppSendResult>;
}

export function createWhatsAppAdapter(config: {
  token?: string;
  phoneId?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioWhatsAppFrom?: string;
  twilioDefaultContentSid?: string;
}): WhatsAppAdapter {
  const token = config.token?.trim() ?? "";
  const phoneId = config.phoneId?.trim() ?? "";
  const twilioSid = config.twilioAccountSid?.trim() ?? "";
  const twilioToken = config.twilioAuthToken?.trim() ?? "";
  const twilioFrom = config.twilioWhatsAppFrom?.trim() ?? "";
  const defaultContentSid = config.twilioDefaultContentSid?.trim() ?? "";

  const hasTwilio = Boolean(twilioSid && twilioToken && twilioFrom);
  const hasMeta = Boolean(token && phoneId);

  return {
    isConfigured: () => hasTwilio || hasMeta,
    providerName: () => (hasTwilio ? "twilio" : hasMeta ? "meta" : "none"),
    async sendText(
      toE164: string,
      body: string,
      options?: { contentSid?: string }
    ): Promise<WhatsAppSendResult> {
      if (hasTwilio) {
        const toFormatted = toE164.startsWith("whatsapp:") ? toE164 : `whatsapp:${toE164}`;
        const fromFormatted = twilioFrom.startsWith("whatsapp:")
          ? twilioFrom
          : `whatsapp:${twilioFrom}`;

        const form = new URLSearchParams();
        form.set("To", toFormatted);
        form.set("From", fromFormatted);
        const sidToUse = options?.contentSid?.trim() || defaultContentSid;
        if (sidToUse) {
          form.set("ContentSid", sidToUse);
        } else {
          form.set("Body", body);
        }

        const basic = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${basic}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
          }
        );

        const text = await res.text();
        if (!res.ok) {
          return {
            configured: true,
            provider: "twilio",
            status: "FAILED",
            error: `Twilio error (${res.status}): ${text.slice(0, 240)}`,
          };
        }
        const data = JSON.parse(text) as { sid?: string };
        return {
          configured: true,
          provider: "twilio",
          status: "SENT",
          providerMessageId: data.sid,
        };
      }

      if (hasMeta) {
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
          return { configured: true, provider: "meta", status: "FAILED", error: err.slice(0, 240) };
        }
        const data = (await res.json()) as { messages?: Array<{ id?: string }> };
        return {
          configured: true,
          provider: "meta",
          status: "SENT",
          providerMessageId: data.messages?.[0]?.id,
        };
      }

      return {
        configured: false,
        status: "PROVIDER_NOT_CONFIGURED",
        error:
          "WhatsApp provider is not configured. Set Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM) or Meta Cloud API credentials in .env.",
      };
    },

    async sendSms(toE164: string, body: string): Promise<WhatsAppSendResult> {
      if (!hasTwilio) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error:
            "Twilio SMS is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM in .env.",
        };
      }

      const toFormatted = toE164.replace(/^whatsapp:/i, "");
      const fromFormatted = twilioFrom.replace(/^whatsapp:/i, "");

      const form = new URLSearchParams();
      form.set("To", toFormatted);
      form.set("From", fromFormatted);
      form.set("Body", body);

      const basic = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${basic}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      );

      const text = await res.text();
      if (!res.ok) {
        return {
          configured: true,
          provider: "twilio",
          status: "FAILED",
          error: `Twilio SMS error (${res.status}): ${text.slice(0, 240)}`,
        };
      }
      const data = JSON.parse(text) as { sid?: string };
      return {
        configured: true,
        provider: "twilio",
        status: "SENT",
        providerMessageId: data.sid,
      };
    },
  };
}
