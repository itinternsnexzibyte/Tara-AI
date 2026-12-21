import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type { Role } from "@tara/shared";
import { CrmLayout } from "./components/CrmLayout.js";
import { PublicLayout } from "./components/PublicLayout.js";
import { useAuth } from "./context/AuthContext.js";
import { LeadDetailPage } from "./features/crm/LeadDetailPage.js";
import { LeadsPage } from "./features/crm/LeadsPage.js";
import { LoginPage } from "./features/crm/LoginPage.js";
import { MarketingPage } from "./features/crm/MarketingPage.js";
import {
  CallsPage,
  FollowUpsPage,
  KnowledgePage,
  PropertiesAdminPage,
  ReportsPage,
  SiteVisitsPage,
} from "./features/crm/OperationsPages.js";
import { PipelinePage } from "./features/crm/PipelinePage.js";
import { SalesPage, SettingsPage } from "./features/crm/SalesAndSettingsPages.js";
import { UsersPage } from "./features/crm/UsersPage.js";
import { VoiceAgentPage } from "./features/crm/VoiceAgentPage.js";
import { WhatsAppPage } from "./features/crm/WhatsAppPage.js";
import { AdminDashboardPage } from "./features/dashboards/AdminDashboardPage.js";
import { ExecutiveDashboardPage } from "./features/dashboards/ExecutiveDashboardPage.js";
import { ManagerDashboardPage } from "./features/dashboards/ManagerDashboardPage.js";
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
    <Routes>
      {/* Main Landing Page -> Signup / Login -> Website */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<MainLoginPage />} />

      {/* Public Real Estate Website */}
      <Route element={<PublicLayout />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<ProjectDetailPage />} />
        <Route path="/lp/:slug" element={<CampaignLandingPage />} />
        <Route path="/share/:token" element={<FamilySharePage />} />
        <Route path="/visit-pass/:visitId" element={<VisitPassPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/design-system" element={<DesignSystemPage />} />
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
  );
}
