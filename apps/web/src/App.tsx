import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { CrmLayout } from "./components/CrmLayout.js";
import { PublicLayout } from "./components/PublicLayout.js";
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
import { OverviewPage } from "./features/crm/OverviewPage.js";
import { PipelinePage } from "./features/crm/PipelinePage.js";
import { SalesPage, SettingsPage } from "./features/crm/SalesAndSettingsPages.js";
import { UsersPage } from "./features/crm/UsersPage.js";
import { VoiceAgentPage } from "./features/crm/VoiceAgentPage.js";
import { WhatsAppPage } from "./features/crm/WhatsAppPage.js";
import {
  AboutPage,
  ContactPage,
  DesignSystemPage,
} from "./features/public/AboutContactGalleryPages.js";
import { MainLoginPage, SignupPage } from "./features/public/AuthPages.js";
import { HomePage } from "./features/public/HomePage.js";
import { LandingPage } from "./features/public/LandingPage.js";
import { ProjectDetailPage } from "./features/public/ProjectDetailPage.js";
import { ProjectsPage } from "./features/public/ProjectsPage.js";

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
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/design-system" element={<DesignSystemPage />} />
      </Route>

      {/* CRM Auth & Workspace */}
      <Route path="/crm/login" element={<LoginPage />} />
      <Route path="/crm" element={<CrmLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:id" element={<LeadDetailPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="voice-agent" element={<VoiceAgentPage />} />
        <Route path="whatsapp" element={<WhatsAppPage />} />
        <Route path="calls" element={<CallsPage />} />
        <Route path="follow-ups" element={<FollowUpsPage />} />
        <Route path="site-visits" element={<SiteVisitsPage />} />
        <Route path="marketing" element={<MarketingPage />} />
        <Route path="sales" element={<SalesPage />} />
        <Route path="properties" element={<PropertiesAdminPage />} />
        <Route path="knowledge" element={<KnowledgePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
