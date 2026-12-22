import React, { useState } from "react";
import { Plus } from "lucide-react";
import { ROLE_LABELS, STAFF_ROLES, type Role } from "@tara/shared";
import { Badge, Button, Card, Dialog, Input, Select } from "@tara/ui";
import { CheckField, DataTable, FormButtons, formValues, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useProjects } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";

interface Staff {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  active: boolean;
  managerId: string | null;
  serviceAreas: string[];
  projectIds: string[];
  monthlyVisitTarget: number | null;
  monthlySalesTarget: number | null;
  selfRegistered: boolean;
  _count: { ownedLeads: number; siteVisits: number };
}

export function UsersPage() {
  const { can, user: me } = useAuth();
  const query = useApi<{ items: Staff[] }>("/api/users");
  const [dialog, setDialog] = useState<"new" | Staff | null>(null);
  const [customers, setCustomers] = useState(false);
  const { run, pending, notice, setNotice } = useAction();
  const manage = can("users.manage");
  return (
    <div className="space-y-6">
      <PageHeader title="Team and roles" description="Staff accounts, who they report to, and what each role may do.">
        <Select aria-label="Show" value={customers ? "customers" : "staff"} onChange={(e) => setCustomers(e.target.value === "customers")}>
          <option value="staff">Staff</option>
          <option value="customers">Website customers</option>
        </Select>
        {manage && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>
            Add person
          </Button>
        )}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) => {
          const review = items.filter((u) => u.selfRegistered && u.role !== "CUSTOMER" && u.active);
          return (
            <>
              {review.length > 0 && (
                <p role="alert" className="rounded-[10px] border border-[#F6C8C3] bg-[#FDECEA] px-4 py-3 text-[14px] text-[#8F2D27]">
                  {review.length} staff {review.length === 1 ? "account was" : "accounts were"} opened through public sign-up: {review.map((u) => u.email).join(", ")}. Switch off any that you do not know.
                </p>
              )}
              <DataTable head={["Name", "Role", "Reports to", "Leads", "Monthly targets", "Status", "Action"]}>
                {items
                  .filter((u) => (u.role === "CUSTOMER") === customers)
                  .map((u) => (
                    <tr key={u.id}>
                      <td>
                        <p className="font-bold">{u.name}</p>
                        <p className="text-[12px] text-[#52635F]">{u.email}</p>
                        {u.selfRegistered && !customers && <Badge tone="danger">Self-registered</Badge>}
                      </td>
                      <td>{ROLE_LABELS[u.role]}</td>
                      <td>{items.find((m) => m.id === u.managerId)?.name ?? "—"}</td>
                      <td>{u._count.ownedLeads}</td>
                      <td className="text-[13px]">
                        {u.monthlyVisitTarget || u.monthlySalesTarget ? `${u.monthlyVisitTarget ?? 0} visits, ${u.monthlySalesTarget ?? 0} sales` : "—"}
                      </td>
                      <td>
                        <Badge tone={u.active ? "teal" : "neutral"}>{u.active ? "Active" : "Off"}</Badge>
                      </td>
                      <td>
                        {manage && (
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="secondary" onClick={() => setDialog(u)}>
                              Edit
                            </Button>
                            {u.id !== me?.id && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={pending}
                                onClick={() => run({ method: "PATCH", path: `/api/users/${u.id}`, body: { active: !u.active }, done: u.active ? "Account switched off and logged out." : "Account is active." })}
                              >
                                {u.active ? "Switch off" : "Switch on"}
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
              </DataTable>
              {dialog && (
                <UserDialog
                  user={dialog === "new" ? undefined : dialog}
                  managers={items.filter((m) => m.active && ["MANAGER", "MARKETING_MANAGER"].includes(m.role))}
                  isSelf={dialog !== "new" && dialog.id === me?.id}
                  onClose={(text) => {
                    setDialog(null);
                    if (text) setNotice({ ok: true, text });
                  }}
                />
              )}
            </>
          );
        }}
      </QueryView>
      {can("roles.manage") && <RoleEditor />}
    </div>
  );
}

function UserDialog({ user: u, managers, isSelf, onClose }: { user?: Staff; managers: Staff[]; isSelf: boolean; onClose: (text?: string) => void }) {
  const { run, pending, notice, fields } = useAction();
  const { user: me } = useAuth();
  const projects = useProjects();
  const [projectIds, setProjectIds] = useState(u?.projectIds ?? []);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const profile = {
      name: v.name,
      phone: v.phone ?? (u ? null : undefined),
      managerId: v.managerId ?? null,
      serviceAreas: (v.serviceAreas ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      projectIds,
      monthlyVisitTarget: v.monthlyVisitTarget ? Number(v.monthlyVisitTarget) : null,
      monthlySalesTarget: v.monthlySalesTarget ? Number(v.monthlySalesTarget) : null,
    };
    if (u) {
      run({
        method: "PATCH",
        path: `/api/users/${u.id}`,
        body: { ...profile, ...(v.role && v.role !== u.role ? { role: v.role } : {}), ...(v.password ? { newPassword: v.password } : {}) },
        then: () => onClose("Account updated."),
      });
    } else run({ method: "POST", path: "/api/users", body: { ...profile, email: v.email, role: v.role, password: v.password }, then: () => onClose("Account created.") });
  }
  const roles: Role[] = (u?.role === "CUSTOMER" ? ["CUSTOMER" as Role, ...STAFF_ROLES] : STAFF_ROLES).filter((r) => r !== "SUPER_ADMIN" || me?.role === "SUPER_ADMIN" || u?.role === r);
  return (
    <Dialog open onClose={() => onClose()} title={u ? `Edit ${u.name}` : "Add person"} maxWidthClass="max-w-2xl">
      <form className="space-y-4" onSubmit={submit}>
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required minLength={2} defaultValue={u?.name} error={fields.name} />
          <Input label="Phone" name="phone" type="tel" defaultValue={u?.phone ?? ""} />
          {!u && <Input label="Email" name="email" type="email" required error={fields.email} />}
          <Select label="Role" name="role" defaultValue={u?.role ?? "INSIDE_SALES_EXECUTIVE"} disabled={isSelf}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
          <Input
            label={u ? "New password (leave empty to keep)" : "Password"}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required={!u}
            error={fields.password ?? fields.newPassword}
          />
          <Select label="Reports to" name="managerId" defaultValue={u?.managerId ?? ""}>
            <option value="">Nobody</option>
            {managers
              .filter((m) => m.id !== u?.id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
          <Input label="Visits per month (target)" name="monthlyVisitTarget" type="number" min={0} max={1000} defaultValue={u?.monthlyVisitTarget ?? ""} />
          <Input label="Sales per month (target)" name="monthlySalesTarget" type="number" min={0} max={1000} defaultValue={u?.monthlySalesTarget ?? ""} />
        </div>
        <Input label="Areas covered (separated by commas)" name="serviceAreas" placeholder="Narapally, Ghatkesar" defaultValue={u?.serviceAreas.join(", ")} hint="New leads go to people who cover the area or project first." />
        <fieldset>
          <legend className="mb-2 text-[14px] font-bold">Projects handled</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {projects.map((p) => (
              <CheckField key={p.id} text={p.name} checked={projectIds.includes(p.id)} onChange={(on) => setProjectIds(on ? [...projectIds, p.id] : projectIds.filter((x) => x !== p.id))} />
            ))}
          </div>
        </fieldset>
        <FormButtons onCancel={() => onClose()} pending={pending} />
      </form>
    </Dialog>
  );
}

interface RoleInfo {
  code: Role;
  label: string;
  locked: boolean;
  permissions: string[];
}
function RoleEditor() {
  const query = useApi<{ items: RoleInfo[]; permissions: Array<{ key: string; label: string }> }>("/api/roles");
  const [code, setCode] = useState<Role>("MANAGER");
  const [draft, setDraft] = useState<string[] | null>(null);
  const { run, pending, notice } = useAction();
  return (
    <Card className="space-y-4">
      <h2 className="text-[18px] font-bold">What each role may do</h2>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items, permissions }) => {
          const role = items.find((r) => r.code === code);
          const current = draft ?? role?.permissions ?? [];
          return (
            <>
              <div className="max-w-sm">
                <Select
                  label="Role"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value as Role);
                    setDraft(null);
                  }}
                >
                  {items
                    .filter((r) => r.code !== "CUSTOMER")
                    .map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                </Select>
              </div>
              {role?.locked ? (
                <p className="text-[14px] text-[#52635F]">This role always has every permission, so nobody can be locked out.</p>
              ) : (
                <>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {permissions.map((p) => (
                      <CheckField key={p.key} text={p.label} checked={current.includes(p.key)} onChange={(on) => setDraft(on ? [...current, p.key] : current.filter((x) => x !== p.key))} />
                    ))}
                  </div>
                  <Button
                    disabled={!draft}
                    loading={pending}
                    onClick={() => run({ method: "PUT", path: `/api/roles/${code}/permissions`, body: { permissions: draft }, done: "Role updated. People see the change after they reload.", then: () => setDraft(null) })}
                  >
                    Save role
                  </Button>
                </>
              )}
            </>
          );
        }}
      </QueryView>
    </Card>
  );
}
