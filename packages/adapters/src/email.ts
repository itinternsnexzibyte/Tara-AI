import net from "node:net";
import tls from "node:tls";

export interface EmailSendResult {
  configured: boolean;
  provider?: "smtp" | "brevo-api";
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

function readSmtpResponse(socket: net.Socket | tls.TLSSocket): Promise<{ code: number; text: string }> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      for (let i = lines.length - 2; i >= 0; i--) {
        const line = lines[i] ?? "";
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), text: buffer.trim() });
          return;
        }
      }
    };
    const onErr = (err: Error) => {
      cleanup();
      reject(err);
    };
    const onClose = () => {
      cleanup();
      reject(new Error("SMTP connection closed unexpectedly"));
    };
    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onErr);
      socket.off("close", onClose);
    };
    socket.on("data", onData);
    socket.on("error", onErr);
    socket.on("close", onClose);
  });
}

async function sendCommand(
  socket: net.Socket | tls.TLSSocket,
  cmd: string,
  expectedCodes: number[]
): Promise<string> {
  socket.write(`${cmd}\r\n`);
  const res = await readSmtpResponse(socket);
  if (!expectedCodes.includes(res.code)) {
    throw new Error(`SMTP ${res.code}: ${res.text.slice(0, 200)}`);
  }
  return res.text;
}

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match?.[1] ?? raw).trim();
}

function parseSenderNameAndEmail(raw: string): { name?: string; email: string } {
  const match = raw.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    const name = match[1]?.trim().replace(/^["']|["']$/g, "");
    const email = match[2]?.trim() ?? raw.trim();
    return { ...(name ? { name } : {}), email };
  }
  return { email: raw.trim() };
}

async function sendViaSmtpPort(params: {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<string> {
  let activeSocket: net.Socket | tls.TLSSocket | null = null;
  try {
    if (params.port === 465) {
      activeSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const s = tls.connect({ host: params.host, port: params.port, servername: params.host }, () =>
          resolve(s)
        );
        s.setTimeout(8_000, () => s.destroy(new Error(`SMTP connection timed out on port ${params.port}`)));
        s.once("error", reject);
      });
    } else {
      activeSocket = await new Promise<net.Socket>((resolve, reject) => {
        const s = net.connect({ host: params.host, port: params.port }, () => resolve(s));
        s.setTimeout(8_000, () => s.destroy(new Error(`SMTP connection timed out on port ${params.port}`)));
        s.once("error", reject);
      });
    }

    const greeting = await readSmtpResponse(activeSocket);
    if (greeting.code !== 220) {
      throw new Error(`SMTP greeting ${greeting.code}: ${greeting.text}`);
    }

    await sendCommand(activeSocket, "EHLO tara-ai.local", [250]);

    if (params.port !== 465) {
      await sendCommand(activeSocket, "STARTTLS", [220]);
      const plain = activeSocket as net.Socket;
      activeSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const upgraded = tls.connect({ socket: plain, servername: params.host }, () =>
          resolve(upgraded)
        );
        upgraded.setTimeout(8_000, () =>
          upgraded.destroy(new Error("SMTP TLS handshake timed out"))
        );
        upgraded.once("error", reject);
      });
      await sendCommand(activeSocket, "EHLO tara-ai.local", [250]);
    }

    await sendCommand(activeSocket, "AUTH LOGIN", [334]);
    await sendCommand(activeSocket, Buffer.from(params.user).toString("base64"), [334]);
    await sendCommand(activeSocket, Buffer.from(params.pass).toString("base64"), [235]);

    const envelopeFrom = extractEmailAddress(params.from);
    const envelopeTo = extractEmailAddress(params.to);
    await sendCommand(activeSocket, `MAIL FROM:<${envelopeFrom}>`, [250]);
    await sendCommand(activeSocket, `RCPT TO:<${envelopeTo}>`, [250, 251]);
    await sendCommand(activeSocket, "DATA", [354]);

    const messageId = `<tara-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@tara-ai.local>`;
    const bodyLines = params.html.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
    const mimePayload = [
      `From: ${params.from}`,
      `To: <${envelopeTo}>`,
      `Subject: ${params.subject.replace(/[\r\n]+/g, " ")}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: ${messageId}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=utf-8`,
      ``,
      bodyLines,
      `.`,
    ].join("\r\n");

    const dataRes = await sendCommand(activeSocket, mimePayload, [250]);
    await sendCommand(activeSocket, "QUIT", [221]).catch(() => {});
    activeSocket.end();
    return dataRes.slice(0, 120);
  } catch (err) {
    activeSocket?.destroy();
    throw err;
  }
}

export function createEmailAdapter(config: {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  brevoApiKey?: string;
  from?: string;
}): EmailAdapter {
  const host = config.smtpHost?.trim() ?? "";
  const port = config.smtpPort ?? 587;
  const user = config.smtpUser?.trim() ?? "";
  const pass = config.smtpPass?.trim() ?? "";
  const brevoApiKey =
    config.brevoApiKey?.trim() || (pass.startsWith("xkeysib-") ? pass : "");
  const from = (config.from?.trim() || user).trim();
  const hasBrevoApi = Boolean(brevoApiKey && from);
  const hasSmtp = Boolean(host && user && pass && from);

  return {
    isConfigured: () => hasBrevoApi || hasSmtp,
    async sendEmail(input): Promise<EmailSendResult> {
      // 1. Prefer HTTPS Brevo REST API (port 443 — never blocked by Render) when xkeysib- key is set
      if (hasBrevoApi) {
        const sender = parseSenderNameAndEmail(from);
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": brevoApiKey,
            "Content-Type": "application/json",
            accept: "application/json",
          },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            sender,
            to: [{ email: extractEmailAddress(input.to) }],
            subject: input.subject,
            htmlContent: input.html,
            ...(input.text ? { textContent: input.text } : {}),
          }),
        });
        const text = await res.text();
        if (!res.ok) {
          return {
            configured: true,
            provider: "brevo-api",
            status: "FAILED",
            error: `Brevo API (${res.status}): ${text.slice(0, 220)}`,
          };
        }
        const parsed = JSON.parse(text) as { messageId?: string };
        return {
          configured: true,
          provider: "brevo-api",
          status: "SENT",
          providerMessageId: parsed.messageId,
        };
      }

      if (!hasSmtp) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error:
            "Set BREVO_API_KEY (recommended on Render) or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM.",
        };
      }

      // 2. Try configured SMTP port, with automatic fallback to port 2525 if 587 is blocked
      const portsToTry = port === 587 ? [587, 2525] : [port];
      let lastErr: unknown = null;
      for (const p of portsToTry) {
        try {
          const msgId = await sendViaSmtpPort({
            host,
            port: p,
            user,
            pass,
            from,
            to: input.to,
            subject: input.subject,
            html: input.html,
          });
          return {
            configured: true,
            provider: "smtp",
            status: "SENT",
            providerMessageId: msgId,
          };
        } catch (err) {
          lastErr = err;
        }
      }

      const rawErr = lastErr instanceof Error ? lastErr.message : "SMTP send failed";
      const hint =
        /timed out|ECONNREFUSED|ENETUNREACH/i.test(rawErr)
          ? " (Cloud hosts like Render often block outbound SMTP ports 587/2525 — add BREVO_API_KEY=xkeysib-... from Brevo -> SMTP & API -> API Keys to send over HTTPS port 443.)"
          : "";
      return {
        configured: true,
        provider: "smtp",
        status: "FAILED",
        error: `${rawErr}${hint}`,
      };
    },
  };
}
