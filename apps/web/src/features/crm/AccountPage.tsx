import React, { useState } from "react";
import { ROLE_LABELS } from "@tara/shared";
import { Button, Card, Input } from "@tara/ui";
import { errorText, formValues, Notice, PageHeader, type NoticeValue } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";

export function AccountPage() {
  const { user, changePassword } = useAuth();
  const [notice, setNotice] = useState<NoticeValue | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    const form = e.currentTarget;
    const v = formValues(e);
    if (v.next !== v.again) return setNotice({ ok: false, text: "The two new passwords are different." });
    setBusy(true);
    try {
      await changePassword(v.current!, v.next!);
      form.reset();
      setNotice({ ok: true, text: "Password changed. Other devices were logged out." });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader title="My account" description={user ? `${user.name}, ${ROLE_LABELS[user.role]}, ${user.email}` : ""} />
      <Card className="max-w-md">
        <form className="space-y-4" onSubmit={(e) => void submit(e)}>
          <h2 className="text-[18px] font-bold">Change password</h2>
          <Notice value={notice} />
          <Input label="Current password" name="current" type="password" autoComplete="current-password" required />
          <Input label="New password" name="next" type="password" autoComplete="new-password" minLength={8} required />
          <Input label="Repeat new password" name="again" type="password" autoComplete="new-password" minLength={8} required />
          <Button type="submit" loading={busy}>
            Change password
          </Button>
        </form>
      </Card>
    </div>
  );
}
