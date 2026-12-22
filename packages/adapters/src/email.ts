export interface EmailSendResult {
  configured: boolean;
  provider?: "resend";
  providerMessageId?: string;
  status: "SENT" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  error?: string;
}

export interface EmailAdapter {
  isConfigured(): boolean;
  sendEmail(input: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<EmailSendResult>;
}

export function createEmailAdapter(config: {
  resendApiKey?: string;
  from?: string;
}): EmailAdapter {
  const apiKey = config.resendApiKey?.trim() ?? "";
  const from = config.from?.trim() ?? "";
  const configured = Boolean(apiKey && from);

  return {
    isConfigured: () => configured,
    async sendEmail(input): Promise<EmailSendResult> {
      if (!configured) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error: "Set RESEND_API_KEY and EMAIL_FROM in .env / Render to enable live email outreach.",
        };
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          ...(input.text ? { text: input.text } : {}),
        }),
      });

      const bodyText = await res.text();
      if (!res.ok) {
        return {
          configured: true,
          provider: "resend",
          status: "FAILED",
          error: `Resend error (${res.status}): ${bodyText.slice(0, 220)}`,
        };
      }

      const parsed = JSON.parse(bodyText) as { id?: string };
      return {
        configured: true,
        provider: "resend",
        status: "SENT",
        providerMessageId: parsed.id,
      };
    },
  };
}
