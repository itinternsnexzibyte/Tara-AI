import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  Clock,
  Kanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  MessagesSquare,
  Mic,
  PhoneCall,
  Plug,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { isStaffRole, ROLE_LABELS, type Permission } from "@tara/shared";
import { Skeleton, TaraLogo } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { apiFetch } from "../lib/api.js";
import { getRoleDashboardPath } from "../lib/roleRoutes.js";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; need?: Permission[]; end?: boolean };
/** Items without `need` are for every staff member. */
const navItems: NavItem[] = [
  { to: "/admin", label: "Admin Dashboard", icon: LayoutDashboard, need: ["dashboard.business"], end: true },
  { to: "/manager", label: "Manager Dashboard", icon: LayoutDashboard, need: ["dashboard.team"], end: true },
  { to: "/my-day", label: "My Day", icon: LayoutDashboard, need: ["followups.manage"], end: true },
  { to: "/crm/leads", label: "Leads", icon: Users, need: ["leads.view"] },
  { to: "/crm/pipeline", label: "Pipeline", icon: Kanban, need: ["leads.view"] },
  { to: "/crm/conversations", label: "Conversations", icon: MessagesSquare, need: ["conversations.view"] },
  { to: "/crm/whatsapp", label: "Send message", icon: MessageCircle, need: ["conversations.reply"] },
  { to: "/crm/calls", label: "Call Logs", icon: PhoneCall, need: ["calls.view"] },
  { to: "/crm/follow-ups", label: "Follow-ups", icon: Clock, need: ["followups.manage"] },
  { to: "/crm/site-visits", label: "Site visits", icon: CalendarCheck, need: ["visits.manage"] },
  { to: "/crm/sales", label: "Sales", icon: ReceiptIndianRupee, need: ["sales.view"] },
  { to: "/crm/holds", label: "Hold Requests", icon: Clock, need: ["holds.manage"] },
  { to: "/crm/properties", label: "Properties", icon: Building2, need: ["projects.view"] },
  { to: "/crm/marketing", label: "Marketing", icon: Megaphone, need: ["campaigns.view"] },
  { to: "/crm/landing-pages", label: "Landing Pages", icon: Building2, need: ["campaigns.view"] },
  { to: "/crm/templates", label: "Message Templates", icon: MessageCircle, need: ["templates.manage"] },
  { to: "/crm/insights", label: "Insights & ROI", icon: BarChart3, need: ["dashboard.team", "dashboard.business", "campaigns.view"] },
  { to: "/crm/reports", label: "Reports", icon: BarChart3, need: ["reports.view"] },
  { to: "/crm/voice-agent", label: "Tara Settings", icon: Mic, need: ["ai.configure"] },
  { to: "/crm/knowledge", label: "AI Knowledge", icon: BookOpen, need: ["knowledge.view"] },
  { to: "/crm/ai-department", label: "AI Department", icon: LayoutDashboard, need: ["campaigns.view"] },
  { to: "/crm/users", label: "Team & Roles", icon: UserCog, need: ["users.view"] },
  { to: "/crm/integrations", label: "Integrations", icon: Plug, need: ["integrations.view"] },
  { to: "/crm/settings", label: "Settings", icon: Settings, need: ["settings.manage"] },
  { to: "/crm/audit", label: "Audit Log", icon: ShieldCheck, need: ["audit.view"] },
  { to: "/crm/privacy", label: "Customer Data", icon: ShieldCheck, need: ["privacy.manage"] },
  { to: "/crm/account", label: "My account", icon: UserCog },
];

export function CrmLayout() {
  const { user, loading, logout, can } = useAuth();
  const qc = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: notifications } = useQuery({
    queryKey: ["crm-notifications"],
    queryFn: () =>
      apiFetch<{
        count: number;
        items: Array<{ id: string; title: string; subtitle: string; href: string; read: boolean }>;
      }>("/api/notifications"),
    enabled: Boolean(user && isStaffRole(user.role)),
    refetchInterval: 30_000,
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F4] p-8">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/crm/login" replace />;
  }
  if (!isStaffRole(user.role)) return <Navigate to="/home" replace />;

  const markAllRead = () =>
    apiFetch("/api/notifications/read-all", { method: "POST" }).then(() => qc.invalidateQueries({ queryKey: ["crm-notifications"] }));

  return (
    <div className="min-h-screen flex bg-[#F6F7F4] text-[#17211F]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0A302C]/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Shadow Dark (#101014) SaaS Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col bg-[#101014] border-r border-[#3D3D47]/60 text-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[68px] items-center justify-between px-5 border-b border-[#3D3D47]/60">
          <Link to={getRoleDashboardPath(user.role)} className="flex items-center gap-2.5 font-display text-[20px] font-semibold tracking-[-0.01em] text-white">
            <TaraLogo size={32} />
            <span>Tara CRM</span>
          </Link>
          <button
            type="button"
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-[8px] text-[#D0D1DB] hover:bg-white/10"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="CRM navigation">
          {navItems
            .filter((item) => !item.need || can(...item.need))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-[14px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] ${
                      isActive
                        ? "bg-[#4169E1] text-white font-bold shadow-[0_6px_18px_-6px_rgba(65,105,225,0.65)]"
                        : "text-[#D0D1DB] hover:bg-[#18181F] hover:text-white"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div>
            <p className="text-[14px] font-bold text-white truncate">{user.name}</p>
            <p className="text-[12px] text-[#DDE8E2]/70">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="text-[12px] font-medium text-[#DDE8E2]/80 hover:text-white underline underline-offset-2"
            >
              Public site
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium text-[#DDE8E2] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-[#D5DDD9] bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#D5DDD9] text-[#0A302C]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="lg:hidden font-display text-[18px] font-semibold text-[#0A302C]">
              Tara CRM
            </span>
            <span className="hidden lg:inline text-[13px] text-[#52635F]">
              Signed in as <strong className="text-[#0A302C]">{user.name}</strong> ({ROLE_LABELS[user.role]})
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notifications, ${notifications?.count ?? 0} unread`}
              aria-expanded={notifOpen}
              className="relative flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#D5DDD9] text-[#0A302C] hover:bg-[#F6F7F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
            >
              <Bell className="h-5 w-5" />
              {(notifications?.count ?? 0) > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#B8863B] px-1 text-[11px] font-bold text-[#17211F]">
                  {notifications!.count}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-[14px] border border-[#D5DDD9] bg-white p-3 z-50"
                style={{ boxShadow: "var(--tara-shadow-popover)" }}
              >
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[13px] font-bold text-[#0A302C]">Alerts ({notifications?.count ?? 0} unread)</p>
                  {(notifications?.count ?? 0) > 0 && (
                    <button type="button" onClick={() => void markAllRead()} className="text-[12px] font-medium text-[#0F4C45] hover:underline">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="mt-1 max-h-72 overflow-y-auto divide-y divide-[#D5DDD9]">
                  {!notifications?.items.length ? (
                    <p className="p-3 text-[13px] text-[#52635F]">No pending alerts.</p>
                  ) : (
                    notifications.items.map((n) => (
                      <Link
                        key={n.id}
                        to={n.href}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-[8px] px-2 py-2.5 hover:bg-[#F6F7F4]"
                      >
                        <p className={`text-[13px] text-[#0A302C] ${n.read ? "" : "font-bold"}`}>{n.title}</p>
                        <p className="text-[12px] text-[#52635F]">{n.subtitle}</p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
