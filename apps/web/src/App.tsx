import React, { Suspense, lazy } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Permission } from "@tara/shared";
import { Skeleton } from "@tara/ui";
import { CrmLayout } from "./components/CrmLayout.js";
import { PublicLayout } from "./components/PublicLayout.js";
import { useAuth } from "./context/AuthContext.js";
import {
  AboutPage,
  ContactPage,
  DesignSystemPage,
} from "./features/public/AboutContactGalleryPages.js";
import { MainLoginPage, SignupPage } from "./features/public/AuthPages.js";
import { CampaignLandingPage, FamilySharePage } from "./features/public/ExtensionPages.js";
import { VisitPassPage } from "./features/public/VisitPassPage.js";
import { HomePage } from "./features/public/HomePage.js";
import { LandingPage } from "./features/public/LandingPage.js";
import { captureAttribution } from "./lib/attribution.js";
import { ForgotPasswordPage, ResetPasswordPage } from "./features/public/PasswordPages.js";
import { ProjectDetailPage } from "./features/public/ProjectDetailPage.js";
import { ProjectsPage } from "./features/public/ProjectsPage.js";
import { getRoleDashboardPath } from "./lib/roleRoutes.js";

const LoginPage = lazy(() => import("./features/crm/LoginPage.js").then((m) => ({ default: m.LoginPage })));
const AccountPage = lazy(() => import("./features/crm/AccountPage.js").then((m) => ({ default: m.AccountPage })));
const AdminDashboardPage = lazy(() => import("./features/dashboards/AdminDashboardPage.js").then((m) => ({ default: m.AdminDashboardPage })));
const ManagerDashboardPage = lazy(() => import("./features/dashboards/ManagerDashboardPage.js").then((m) => ({ default: m.ManagerDashboardPage })));
const ExecutiveDashboardPage = lazy(() => import("./features/dashboards/ExecutiveDashboardPage.js").then((m) => ({ default: m.ExecutiveDashboardPage })));
const LeadsPage = lazy(() => import("./features/crm/LeadsPage.js").then((m) => ({ default: m.LeadsPage })));
const LeadDetailPage = lazy(() => import("./features/crm/LeadDetailPage.js").then((m) => ({ default: m.LeadDetailPage })));
const DuplicatesPage = lazy(() => import("./features/crm/DuplicatesPage.js").then((m) => ({ default: m.DuplicatesPage })));
const PipelinePage = lazy(() => import("./features/crm/PipelinePage.js").then((m) => ({ default: m.PipelinePage })));
const ConversationsPage = lazy(() => import("./features/crm/ConversationsPage.js").then((m) => ({ default: m.ConversationsPage })));
const WhatsAppPage = lazy(() => import("./features/crm/WhatsAppPage.js").then((m) => ({ default: m.WhatsAppPage })));
const CallsPage = lazy(() => import("./features/crm/CallsPage.js").then((m) => ({ default: m.CallsPage })));
const FollowUpsPage = lazy(() => import("./features/crm/FollowUpsPage.js").then((m) => ({ default: m.FollowUpsPage })));
const SiteVisitsPage = lazy(() => import("./features/crm/SiteVisitsPage.js").then((m) => ({ default: m.SiteVisitsPage })));
const SalesPage = lazy(() => import("./features/crm/SalesPage.js").then((m) => ({ default: m.SalesPage })));
const HoldsConsolePage = lazy(() => import("./features/crm/HoldsConsolePage.js").then((m) => ({ default: m.HoldsConsolePage })));
const PropertiesAdminPage = lazy(() => import("./features/crm/PropertiesAdminPage.js").then((m) => ({ default: m.PropertiesAdminPage })));
const MarketingPage = lazy(() => import("./features/crm/MarketingPage.js").then((m) => ({ default: m.MarketingPage })));
const LandingPagesConsolePage = lazy(() => import("./features/crm/LandingPagesConsolePage.js").then((m) => ({ default: m.LandingPagesConsolePage })));
const TemplatesPage = lazy(() => import("./features/crm/TemplatesPage.js").then((m) => ({ default: m.TemplatesPage })));
const InsightsDashboardPage = lazy(() => import("./features/crm/InsightsDashboardPage.js").then((m) => ({ default: m.InsightsDashboardPage })));
const ReportsPage = lazy(() => import("./features/crm/ReportsPage.js").then((m) => ({ default: m.ReportsPage })));
const VoiceAgentPage = lazy(() => import("./features/crm/VoiceAgentPage.js").then((m) => ({ default: m.VoiceAgentPage })));
const KnowledgePage = lazy(() => import("./features/crm/KnowledgePage.js").then((m) => ({ default: m.KnowledgePage })));
const AiDepartmentPage = lazy(() => import("./features/crm/AiDepartmentPage.js").then((m) => ({ default: m.AiDepartmentPage })));
const UsersPage = lazy(() => import("./features/crm/UsersPage.js").then((m) => ({ default: m.UsersPage })));
const IntegrationsPage = lazy(() => import("./features/crm/IntegrationsPage.js").then((m) => ({ default: m.IntegrationsPage })));
const SettingsPage = lazy(() => import("./features/crm/SettingsPage.js").then((m) => ({ default: m.SettingsPage })));
const AuditLogPage = lazy(() => import("./features/crm/AuditLogPage.js").then((m) => ({ default: m.AuditLogPage })));
const PrivacyPage = lazy(() => import("./features/crm/PrivacyPage.js").then((m) => ({ default: m.PrivacyPage })));

const CRM_PAGES: Array<[path: string, any: Permission[], Page: React.ComponentType]> = [
  ["leads", ["leads.view"], LeadsPage],
  ["leads/duplicates", ["leads.merge"], DuplicatesPage],
  ["leads/:id", ["leads.view"], LeadDetailPage],
  ["pipeline", ["leads.view"], PipelinePage],
  ["conversations", ["conversations.view"], ConversationsPage],
  ["whatsapp", ["conversations.reply"], WhatsAppPage],
  ["calls", ["calls.view"], CallsPage],
  ["follow-ups", ["followups.manage"], FollowUpsPage],
  ["site-visits", ["visits.manage"], SiteVisitsPage],
  ["sales", ["sales.view"], SalesPage],
  ["holds", ["holds.view"], HoldsConsolePage],
  ["properties", ["projects.view"], PropertiesAdminPage],
  ["marketing", ["campaigns.view"], MarketingPage],
  ["landing-pages", ["campaigns.view"], LandingPagesConsolePage],
  ["templates", ["templates.manage"], TemplatesPage],
  ["insights", ["dashboard.team", "dashboard.business", "campaigns.view"], InsightsDashboardPage],
  ["reports", ["reports.view"], ReportsPage],
  ["voice-agent", ["ai.configure"], VoiceAgentPage],
  ["knowledge", ["knowledge.view"], KnowledgePage],
  ["ai-department", ["campaigns.view"], AiDepartmentPage],
  ["users", ["users.view"], UsersPage],
  ["integrations", ["integrations.view"], IntegrationsPage],
  ["settings", ["settings.manage"], SettingsPage],
  ["audit", ["audit.view"], AuditLogPage],
  ["privacy", ["privacy.manage"], PrivacyPage],
];

function WebsiteAuthGuard({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] p-8">
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

captureAttribution();

/** Sends people without the permission to My Day, which every staff member may open. The API enforces the same rule. */
function Need({ any, children }: { any: Permission[]; children: React.ReactElement }) {
  const { user, can } = useAuth();
  if (!user) return <Navigate to="/crm/login" replace />;
  return can(...any) ? children : <Navigate to="/my-day" replace />;
}

function RoleDashboardRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/crm/login" replace />;
  return <Navigate to={getRoleDashboardPath(user.role)} replace />;
}

export function App() {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-64 w-full" /></div>}>
    <Routes>
      {/* Main Landing Page -> Signup / Login -> Website */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<MainLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Gated Real Estate Website (requires account / login) */}
      <Route element={<PublicLayout />}>
        <Route
          path="/home"
          element={
            <WebsiteAuthGuard>
              <HomePage />
            </WebsiteAuthGuard>
          }
        />
        <Route
          path="/projects"
          element={
            <WebsiteAuthGuard>
              <ProjectsPage />
            </WebsiteAuthGuard>
          }
        />
        <Route
          path="/projects/:slug"
          element={
            <WebsiteAuthGuard>
              <ProjectDetailPage />
            </WebsiteAuthGuard>
          }
        />
        <Route
          path="/about"
          element={
            <WebsiteAuthGuard>
              <AboutPage />
            </WebsiteAuthGuard>
          }
        />
        <Route
          path="/contact"
          element={
            <WebsiteAuthGuard>
              <ContactPage />
            </WebsiteAuthGuard>
          }
        />
        <Route
          path="/design-system"
          element={
            <WebsiteAuthGuard>
              <DesignSystemPage />
            </WebsiteAuthGuard>
          }
        />
        {/* Shareable external links */}
        <Route path="/lp/:slug" element={<CampaignLandingPage />} />
        <Route path="/share/:token" element={<FamilySharePage />} />
        <Route path="/visit-pass/:visitId" element={<VisitPassPage />} />
      </Route>

      {/* CRM Auth & Role-Based Dashboards */}
      <Route path="/crm/login" element={<LoginPage />} />
      <Route element={<CrmLayout />}>
        <Route path="/admin" element={<Need any={["dashboard.business"]}><AdminDashboardPage /></Need>} />
        <Route path="/manager" element={<Need any={["dashboard.team", "dashboard.business"]}><ManagerDashboardPage /></Need>} />
        {/* Every staff role may open My Day, so it is also the fallback */}
        <Route path="/my-day" element={<ExecutiveDashboardPage />} />
      </Route>

      <Route path="/crm" element={<CrmLayout />}>
        <Route index element={<RoleDashboardRedirect />} />
        {CRM_PAGES.map(([path, any, Page]) => (
          <Route key={path} path={path} element={<Need any={any}><Page /></Need>} />
        ))}
        <Route path="account" element={<AccountPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
