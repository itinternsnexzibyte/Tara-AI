import net from "node:net";
import tls from "node:tls";

export interface EmailSendResult {
  configured: boolean;
  provider?: "smtp";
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
      // Complete response ends with a line whose 4th char is a space ("250 OK")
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

export function createEmailAdapter(config: {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  from?: string;
}): EmailAdapter {
  const host = config.smtpHost?.trim() ?? "";
  const port = config.smtpPort ?? 587;
  const user = config.smtpUser?.trim() ?? "";
  const pass = config.smtpPass?.trim() ?? "";
  const from = (config.from?.trim() || user).trim();
  const configured = Boolean(host && user && pass && from);

  return {
    isConfigured: () => configured,
    async sendEmail(input): Promise<EmailSendResult> {
      if (!configured) {
        return {
          configured: false,
          status: "PROVIDER_NOT_CONFIGURED",
          error:
            "Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in .env / Render to enable live email outreach.",
        };
      }

      let activeSocket: net.Socket | tls.TLSSocket | null = null;
      try {
        if (port === 465) {
          activeSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
            const s = tls.connect({ host, port, servername: host }, () => resolve(s));
            s.setTimeout(10_000, () => s.destroy(new Error("SMTP connection timed out")));
            s.once("error", reject);
          });
        } else {
          const rawSocket = await new Promise<net.Socket>((resolve, reject) => {
            const s = net.connect({ host, port }, () => resolve(s));
            s.setTimeout(10_000, () => s.destroy(new Error("SMTP connection timed out")));
            s.once("error", reject);
          });
          activeSocket = rawSocket;
        }

        const greeting = await readSmtpResponse(activeSocket);
        if (greeting.code !== 220) {
          throw new Error(`SMTP greeting ${greeting.code}: ${greeting.text}`);
        }

        await sendCommand(activeSocket, "EHLO tara-ai.local", [250]);

        if (port !== 465) {
          await sendCommand(activeSocket, "STARTTLS", [220]);
          const plain = activeSocket as net.Socket;
          activeSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
            const upgraded = tls.connect({ socket: plain, servername: host }, () =>
              resolve(upgraded)
            );
            upgraded.setTimeout(10_000, () =>
              upgraded.destroy(new Error("SMTP TLS handshake timed out"))
            );
            upgraded.once("error", reject);
          });
          await sendCommand(activeSocket, "EHLO tara-ai.local", [250]);
        }

        await sendCommand(activeSocket, "AUTH LOGIN", [334]);
        await sendCommand(activeSocket, Buffer.from(user).toString("base64"), [334]);
        await sendCommand(activeSocket, Buffer.from(pass).toString("base64"), [235]);

        const envelopeFrom = extractEmailAddress(from);
        const envelopeTo = extractEmailAddress(input.to);
        await sendCommand(activeSocket, `MAIL FROM:<${envelopeFrom}>`, [250]);
        await sendCommand(activeSocket, `RCPT TO:<${envelopeTo}>`, [250, 251]);
        await sendCommand(activeSocket, "DATA", [354]);

        const messageId = `<tara-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@tara-ai.local>`;
        const bodyLines = input.html
          .replace(/\r?\n/g, "\r\n")
          .replace(/^\./gm, "..");
        const mimePayload = [
          `From: ${from}`,
          `To: <${envelopeTo}>`,
          `Subject: ${input.subject.replace(/[\r\n]+/g, " ")}`,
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

        return {
          configured: true,
          provider: "smtp",
          status: "SENT",
          providerMessageId: dataRes.slice(0, 120),
        };
      } catch (err) {
        activeSocket?.destroy();
        return {
          configured: true,
          provider: "smtp",
          status: "FAILED",
          error: err instanceof Error ? err.message : "SMTP send failed",
        };
      }
    },
  };
}
