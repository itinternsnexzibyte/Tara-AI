import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, Card, Input, TaraLogo } from "@tara/ui";
import { errorText, formValues, Notice, type NoticeValue } from "../../components/CrmKit.js";
import { apiFetch } from "../../lib/api.js";

function Frame({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F5F7] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" aria-label="Hyderabad Properties home">
            <TaraLogo size={40} />
          </Link>
          <h1 className="mt-3 font-display text-[28px] font-semibold text-[#101014]">{title}</h1>
          <p className="mt-1.5 text-[14px] text-[#3D3D47]">{intro}</p>
        </div>
        <Card>{children}</Card>
        <p className="text-center text-[14px]">
          <Link to="/login" className="font-bold text-[#4169E1] hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </main>
  );
}

function useSubmit() {
  const [notice, setNotice] = useState<NoticeValue | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(path: string, body: object, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch(path, { method: "POST", body: JSON.stringify(body) });
      setNotice({ ok: true, text: success });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }
  return { notice, setNotice, busy, submit };
}

export function ForgotPasswordPage() {
  const { notice, busy, submit } = useSubmit();
  return (
    <Frame title="Reset your password" intro="Enter your account email and we will send a reset link.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const { email } = formValues(e);
          void submit("/api/auth/forgot-password", { email }, "If this email has an account, a reset link is on its way. If nothing arrives, ask your administrator to set a new password.");
        }}
      >
        <Notice value={notice} />
        <Input label="Email address" name="email" type="email" autoComplete="email" required />
        <Button type="submit" size="lg" loading={busy} className="w-full">
          Send reset link
        </Button>
      </form>
    </Frame>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const { notice, setNotice, busy, submit } = useSubmit();
  return (
    <Frame title="Choose a new password" intro="Use at least 8 characters.">
      {!token ? (
        <Notice value={{ ok: false, text: "This link is incomplete. Open it again from your email, or request a new one." }} />
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            const { password, again } = formValues(e);
            if (password !== again) return setNotice({ ok: false, text: "The two passwords are different." });
            void submit("/api/auth/reset-password", { token, password }, "Password changed. You can log in now.");
          }}
        >
          <Notice value={notice} />
          {!notice?.ok && (
            <>
              <Input label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required />
              <Input label="Repeat new password" name="again" type="password" autoComplete="new-password" minLength={8} required />
              <Button type="submit" size="lg" loading={busy} className="w-full">
                Change password
              </Button>
            </>
          )}
        </form>
      )}
    </Frame>
  );
}
