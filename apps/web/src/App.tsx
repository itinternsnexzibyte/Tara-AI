import React, { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type { Role } from "@tara/shared";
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
import { CampaignLandingPage, FamilySharePage, VisitPassPage } from "./features/public/ExtensionPages.js";
import { HomePage } from "./features/public/HomePage.js";
import { LandingPage } from "./features/public/LandingPage.js";
import { ProjectDetailPage } from "./features/public/ProjectDetailPage.js";
import { ProjectsPage } from "./features/public/ProjectsPage.js";
import { getRoleDashboardPath } from "./lib/roleRoutes.js";

const LeadDetailPage = lazy(() =>
  import("./features/crm/LeadDetailPage.js").then((m) => ({ default: m.LeadDetailPage }))
);
const LeadsPage = lazy(() =>
  import("./features/crm/LeadsPage.js").then((m) => ({ default: m.LeadsPage }))
);
const LoginPage = lazy(() =>
  import("./features/crm/LoginPage.js").then((m) => ({ default: m.LoginPage }))
);
const MarketingPage = lazy(() =>
  import("./features/crm/MarketingPage.js").then((m) => ({ default: m.MarketingPage }))
);
const CallsPage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.CallsPage }))
);
const FollowUpsPage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.FollowUpsPage }))
);
const KnowledgePage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.KnowledgePage }))
);
const PropertiesAdminPage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.PropertiesAdminPage }))
);
const ReportsPage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.ReportsPage }))
);
const SiteVisitsPage = lazy(() =>
  import("./features/crm/OperationsPages.js").then((m) => ({ default: m.SiteVisitsPage }))
);
const PipelinePage = lazy(() =>
  import("./features/crm/PipelinePage.js").then((m) => ({ default: m.PipelinePage }))
);
const SalesPage = lazy(() =>
  import("./features/crm/SalesAndSettingsPages.js").then((m) => ({ default: m.SalesPage }))
);
const SettingsPage = lazy(() =>
  import("./features/crm/SalesAndSettingsPages.js").then((m) => ({ default: m.SettingsPage }))
);
const UsersPage = lazy(() =>
  import("./features/crm/UsersPage.js").then((m) => ({ default: m.UsersPage }))
);
const VoiceAgentPage = lazy(() =>
  import("./features/crm/VoiceAgentPage.js").then((m) => ({ default: m.VoiceAgentPage }))
);
const WhatsAppPage = lazy(() =>
  import("./features/crm/WhatsAppPage.js").then((m) => ({ default: m.WhatsAppPage }))
);
const AiDepartmentPage = lazy(() =>
  import("./features/crm/AiDepartmentPage.js").then((m) => ({ default: m.AiDepartmentPage }))
);
const HoldsConsolePage = lazy(() =>
  import("./features/crm/ExtensionConsoles.js").then((m) => ({ default: m.HoldsConsolePage }))
);
const LandingPagesConsolePage = lazy(() =>
  import("./features/crm/ExtensionConsoles.js").then((m) => ({ default: m.LandingPagesConsolePage }))
);
const InsightsDashboardPage = lazy(() =>
  import("./features/crm/ExtensionConsoles.js").then((m) => ({ default: m.InsightsDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import("./features/dashboards/AdminDashboardPage.js").then((m) => ({ default: m.AdminDashboardPage }))
);
const ExecutiveDashboardPage = lazy(() =>
  import("./features/dashboards/ExecutiveDashboardPage.js").then((m) => ({ default: m.ExecutiveDashboardPage }))
);
const ManagerDashboardPage = lazy(() =>
  import("./features/dashboards/ManagerDashboardPage.js").then((m) => ({ default: m.ManagerDashboardPage }))
);

function WebsiteAuthGuard({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] p-8">
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RoleGuard({ allowed, children }: { allowed: Role[]; children: React.ReactElement }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/crm/login" replace />;
  if (!allowed.includes(user.role)) {
    return <Navigate to={getRoleDashboardPath(user.role)} replace />;
  }
  return children;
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
        <Route
          path="/admin"
          element={
            <RoleGuard allowed={["ADMIN"]}>
              <AdminDashboardPage />
            </RoleGuard>
          }
        />
        <Route
          path="/manager"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <ManagerDashboardPage />
            </RoleGuard>
          }
        />
        <Route
          path="/my-day"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER", "EXECUTIVE"]}>
              <ExecutiveDashboardPage />
            </RoleGuard>
          }
        />
      </Route>

      <Route path="/crm" element={<CrmLayout />}>
        <Route index element={<RoleDashboardRedirect />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:id" element={<LeadDetailPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route
          path="voice-agent"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <VoiceAgentPage />
            </RoleGuard>
          }
        />
        <Route
          path="ai-department"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <AiDepartmentPage />
            </RoleGuard>
          }
        />
        <Route path="whatsapp" element={<WhatsAppPage />} />
        <Route path="calls" element={<CallsPage />} />
        <Route path="follow-ups" element={<FollowUpsPage />} />
        <Route path="site-visits" element={<SiteVisitsPage />} />
        <Route
          path="marketing"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <MarketingPage />
            </RoleGuard>
          }
        />
        <Route
          path="landing-pages"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <LandingPagesConsolePage />
            </RoleGuard>
          }
        />
        <Route
          path="holds"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <HoldsConsolePage />
            </RoleGuard>
          }
        />
        <Route
          path="insights"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <InsightsDashboardPage />
            </RoleGuard>
          }
        />
        <Route path="sales" element={<SalesPage />} />
        <Route
          path="properties"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <PropertiesAdminPage />
            </RoleGuard>
          }
        />
        <Route
          path="knowledge"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <KnowledgePage />
            </RoleGuard>
          }
        />
        <Route
          path="reports"
          element={
            <RoleGuard allowed={["ADMIN", "MANAGER"]}>
              <ReportsPage />
            </RoleGuard>
          }
        />
        <Route
          path="users"
          element={
            <RoleGuard allowed={["ADMIN"]}>
              <UsersPage />
            </RoleGuard>
          }
        />
        <Route
          path="settings"
          element={
            <RoleGuard allowed={["ADMIN"]}>
              <SettingsPage />
            </RoleGuard>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
