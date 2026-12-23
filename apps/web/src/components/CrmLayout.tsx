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
  Home,
  Inbox,
  LayoutDashboard,
  Newspaper,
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
import { isStaffRole, ROLE_LABELS, staffPortalFor, type Permission, type StaffPortal } from "@tara/shared";
import { Skeleton, TaraLogo } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { apiFetch } from "../lib/api.js";
import { getRoleDashboardPath } from "../lib/roleRoutes.js";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; need?: Permission[]; end?: boolean };
/** Everyone's menu starts with the dashboard of their own login. The others stay reachable by address for those allowed. */
const DASHBOARDS: Record<StaffPortal, NavItem> = {
  admin: { to: "/admin", label: "Admin Dashboard", icon: LayoutDashboard, need: ["dashboard.business"], end: true },
  manager: { to: "/manager", label: "Manager Dashboard", icon: LayoutDashboard, need: ["dashboard.team"], end: true },
  executive: { to: "/my-day", label: "My Day", icon: LayoutDashboard, end: true },
};
const ADMINISTRATION = "Administration";
/** The rest is grouped by kind of work. A group without anything the person may open is left out. */
const GROUPS: Array<[title: string, items: NavItem[]]> = [
  [
    "Leads and customers",
    [
      { to: "/crm/leads", label: "Leads", icon: Users, need: ["leads.view"] },
      { to: "/crm/pipeline", label: "Pipeline", icon: Kanban, need: ["leads.view"] },
      { to: "/crm/conversations", label: "Conversations", icon: MessagesSquare, need: ["conversations.view"] },
      { to: "/crm/whatsapp", label: "Send message", icon: MessageCircle, need: ["conversations.reply"] },
      { to: "/crm/calls", label: "Call Logs", icon: PhoneCall, need: ["calls.view"] },
      { to: "/crm/follow-ups", label: "Follow-ups", icon: Clock, need: ["followups.manage"] },
      { to: "/crm/site-visits", label: "Site visits", icon: CalendarCheck, need: ["visits.manage"] },
      { to: "/crm/sales", label: "Sales", icon: ReceiptIndianRupee, need: ["sales.view"] },
      { to: "/crm/holds", label: "Hold Requests", icon: Clock, need: ["holds.manage"] },
    ],
  ],
  [
    "Properties and website",
    [
      { to: "/crm/properties", label: "Projects", icon: Building2, need: ["projects.view"] },
      { to: "/crm/listings", label: "Listings", icon: Home, need: ["listings.view"] },
      { to: "/crm/submissions", label: "Owner submissions", icon: Inbox, need: ["submissions.review"] },
      { to: "/crm/articles", label: "Articles", icon: Newspaper, need: ["articles.manage"] },
    ],
  ],
  [
    "Marketing and reports",
    [
      { to: "/crm/marketing", label: "Marketing", icon: Megaphone, need: ["campaigns.view"] },
      { to: "/crm/landing-pages", label: "Landing Pages", icon: Building2, need: ["campaigns.view"] },
      { to: "/crm/templates", label: "Message Templates", icon: MessageCircle, need: ["templates.manage"] },
      { to: "/crm/insights", label: "Insights & ROI", icon: BarChart3, need: ["dashboard.team", "dashboard.business", "campaigns.view"] },
      { to: "/crm/reports", label: "Reports", icon: BarChart3, need: ["reports.view"] },
    ],
  ],
  [
    "Tara",
    [
      { to: "/crm/voice-agent", label: "Tara Settings", icon: Mic, need: ["ai.configure"] },
      { to: "/crm/knowledge", label: "AI Knowledge", icon: BookOpen, need: ["knowledge.view"] },
      { to: "/crm/ai-department", label: "AI Department", icon: LayoutDashboard, need: ["campaigns.view"] },
    ],
  ],
  [
    ADMINISTRATION,
    [
      { to: "/crm/users", label: "Team & Roles", icon: UserCog, need: ["users.view"] },
      { to: "/crm/integrations", label: "Integrations", icon: Plug, need: ["integrations.view"] },
      { to: "/crm/settings", label: "Settings", icon: Settings, need: ["settings.manage"] },
      { to: "/crm/audit", label: "Audit Log", icon: ShieldCheck, need: ["audit.view"] },
      { to: "/crm/privacy", label: "Customer Data", icon: ShieldCheck, need: ["privacy.manage"] },
    ],
  ],
  ["You", [{ to: "/crm/account", label: "My account", icon: UserCog }]],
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
      <div className="flex min-h-screen items-center justify-center bg-ivory p-8">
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
  if (!isStaffRole(user.role)) return <Navigate to="/" replace />;

  const portal = staffPortalFor(user.role)!;
  // An edited role may lack its dashboard. My Day is open to all staff
  const dashboard = can(...(DASHBOARDS[portal].need ?? [])) ? DASHBOARDS[portal] : DASHBOARDS.executive;
  // Running the system is what sets an admin apart, so it comes first for them
  const groups = portal === "admin" ? [...GROUPS].sort((a, b) => Number(b[0] === ADMINISTRATION) - Number(a[0] === ADMINISTRATION)) : GROUPS;
  const navLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-control px-3 py-2.5 text-[14px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
            isActive
              ? "bg-gold text-ink font-semibold"
              : "text-beige hover:bg-night-raised hover:text-white"
          }`
        }
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </NavLink>
    );
  };

  const markAllRead = () =>
    apiFetch("/api/notifications/read-all", { method: "POST" }).then(() => qc.invalidateQueries({ queryKey: ["crm-notifications"] }));

  return (
    <div className="min-h-screen flex bg-ivory text-ink">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-night/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col bg-night border-r border-night-line/60 text-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[68px] items-center justify-between px-5 border-b border-night-line/60">
          <Link to={getRoleDashboardPath(user.role)} className="flex items-center gap-2.5 font-display text-[20px] font-semibold tracking-[-0.01em] text-white">
            <TaraLogo size={32} />
            <span>Tara CRM</span>
          </Link>
          <button
            type="button"
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-control text-beige hover:bg-white/10"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="CRM navigation">
          {navLink(dashboard)}
          {groups.map(([title, items]) => {
            const allowed = items.filter((item) => !item.need || can(...item.need));
            if (!allowed.length) return null;
            return (
              <div key={title} role="group" aria-label={title} className="space-y-1 pt-4">
                <p aria-hidden="true" className="px-3 pb-1 text-[12px] font-semibold text-gold">{title}</p>
                {allowed.map(navLink)}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div>
            <p className="text-[14px] font-bold text-white truncate">{user.name}</p>
            <p className="text-[12px] text-beige/70">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="text-[12px] font-medium text-beige/80 hover:text-white underline underline-offset-2"
            >
              Public site
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-[12px] font-medium text-beige hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-line bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-control border border-line text-ink"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="lg:hidden font-display text-[18px] font-semibold text-ink">
              Tara CRM
            </span>
            <span className="hidden lg:inline text-[13px] text-muted">
              Signed in as <strong className="text-ink">{user.name}</strong> ({ROLE_LABELS[user.role]})
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={`Notifications, ${notifications?.count ?? 0} unread`}
              aria-expanded={notifOpen}
              className="relative flex h-11 w-11 items-center justify-center rounded-control border border-line text-ink hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Bell className="h-5 w-5" />
              {(notifications?.count ?? 0) > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-gold-dark px-1 text-[11px] font-bold text-ink">
                  {notifications!.count}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-white p-3 z-50"
                style={{ boxShadow: "var(--tara-shadow-popover)" }}
              >
                <div className="flex items-center justify-between px-2 py-1">
                  <p className="text-[13px] font-bold text-ink">Alerts ({notifications?.count ?? 0} unread)</p>
                  {(notifications?.count ?? 0) > 0 && (
                    <button type="button" onClick={() => void markAllRead()} className="text-[12px] font-medium text-burgundy hover:underline">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="mt-1 max-h-72 overflow-y-auto divide-y divide-line">
                  {!notifications?.items.length ? (
                    <p className="p-3 text-[13px] text-muted">No pending alerts.</p>
                  ) : (
                    notifications.items.map((n) => (
                      <Link
                        key={n.id}
                        to={n.href}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-control px-2 py-2.5 hover:bg-ivory"
                      >
                        <p className={`text-[13px] text-ink ${n.read ? "" : "font-bold"}`}>{n.title}</p>
                        <p className="text-[12px] text-muted">{n.subtitle}</p>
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
