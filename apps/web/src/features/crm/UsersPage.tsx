import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ROLES } from "@tara/shared";
import { Badge, Button, Dialog, ErrorState, Input, Select, Skeleton, Table } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";

interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  active: boolean;
  _count: { ownedLeads: number; siteVisits: number };
}

export function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "EXECUTIVE",
    password: "",
  });
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-staff-users"],
    queryFn: () => apiFetch<{ items: StaffUser[] }>("/api/users"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/users", { method: "POST", body: JSON.stringify(form) }),
    onSuccess: () => {
      setOpen(false);
      setErrMsg(null);
      setForm({ name: "", email: "", phone: "", role: "EXECUTIVE", password: "" });
      qc.invalidateQueries({ queryKey: ["crm-staff-users"] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : "Could not create user"),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify({ active }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crm-staff-users"] }),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) {
    return (
      <ErrorState
        title="Team directory unavailable"
        message={error instanceof Error ? error.message : "Admin or Manager role required."}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Team & Roles
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Role-based access control is enforced at the API layer for every request.
          </p>
        </div>
        {me?.role === "ADMIN" && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
            Add team member
          </Button>
        )}
      </div>

      <Table>
        <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Assigned Leads</th>
            <th className="px-4 py-3">Site Visits</th>
            <th className="px-4 py-3">Status</th>
            {me?.role === "ADMIN" && <th className="px-4 py-3">Action</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#D5DDD9]">
          {data.items.map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-3">
                <p className="font-bold text-[#0A302C]">{u.name}</p>
                <p className="text-[12px] text-[#52635F]">{u.email}</p>
              </td>
              <td className="px-4 py-3">
                <Badge tone={u.role === "ADMIN" ? "brass" : "teal"}>{u.role}</Badge>
              </td>
              <td className="px-4 py-3 font-semibold">{u._count.ownedLeads}</td>
              <td className="px-4 py-3 font-semibold">{u._count.siteVisits}</td>
              <td className="px-4 py-3">
                <Badge tone={u.active ? "teal" : "neutral"}>{u.active ? "Active" : "Inactive"}</Badge>
              </td>
              {me?.role === "ADMIN" && (
                <td className="px-4 py-3">
                  {u.id !== me.id && (
                    <Button
                      size="sm"
                      variant={u.active ? "secondary" : "primary"}
                      onClick={() => toggleMutation.mutate({ id: u.id, active: !u.active })}
                    >
                      {u.active ? "Deactivate" : "Reactivate"}
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>

      <Dialog open={open} onClose={() => setOpen(false)} title="Add staff account">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          {errMsg && (
            <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#B23A32]">
              {errMsg}
            </p>
          )}
          <Input
            label="Full name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Work email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
          <Input
            label="Initial password (min 8 chars)"
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create account
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
