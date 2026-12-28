import React, { Suspense, lazy } from "react";
import { matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Permission } from "@tara/shared";
import { Skeleton } from "@tara/ui";
import { PublicLayout } from "./components/PublicLayout.js";
import { useAuth } from "./context/AuthContext.js";
import { NotFoundPage } from "./features/public/NotFoundPage.js";
import { HomePage, HomeSections } from "./features/public/HomePage.js";
import { page, type Page } from "./lib/page.js";
import { getRoleDashboardPath } from "./lib/roleRoutes.js";

const MainLoginPage = lazy(() => import("./features/public/AuthPages.js").then((m) => ({ default: m.MainLoginPage })));
const SignupPage = lazy(() => import("./features/public/AuthPages.js").then((m) => ({ default: m.SignupPage })));
const LandingPage = lazy(() => import("./features/public/LandingPage.js").then((m) => ({ default: m.LandingPage })));
const ForgotPasswordPage = lazy(() => import("./features/public/PasswordPages.js").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("./features/public/PasswordPages.js").then((m) => ({ default: m.ResetPasswordPage })));

const CrmLayout = lazy(() => import("./components/CrmLayout.js").then((m) => ({ default: m.CrmLayout })));
const StaffLoginChoicePage = lazy(() => import("./features/crm/LoginPage.js").then((m) => ({ default: m.StaffLoginChoicePage })));
const StaffLoginPage = lazy(() => import("./features/crm/LoginPage.js").then((m) => ({ default: m.StaffLoginPage })));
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
const ListingsPage = lazy(() => import("./features/crm/ListingsPage.js").then((m) => ({ default: m.ListingsPage })));
const SubmissionsPage = lazy(() => import("./features/crm/SubmissionsPage.js").then((m) => ({ default: m.SubmissionsPage })));
const ArticlesPage = lazy(() => import("./features/crm/ArticlesPage.js").then((m) => ({ default: m.ArticlesPage })));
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

/** Every page of the property website except the homepage. The last three are private links that staff send out. */
const PUBLIC_PAGES: Array<[path: string, Page: Page]> = [
  ["/properties", page(() => import("./features/public/PropertiesPage.js").then((m) => m.PropertiesPage))],
  ["/properties/:slug", page(() => import("./features/public/PropertyPage.js").then((m) => m.PropertyPage))],
  ["/favourites", page(() => import("./features/public/SavedPages.js").then((m) => m.FavouritesPage))],
  ["/submit-your-property", page(() => import("./features/public/SubmitPropertyPage.js").then((m) => m.SubmitPropertyPage))],
  ["/post-your-requirement", page(() => import("./features/public/RequirementPage.js").then((m) => m.RequirementPage))],
  ["/compare", page(() => import("./features/public/SavedPages.js").then((m) => m.ComparePage))],
  ["/projects", page(() => import("./features/public/ProjectsPage.js").then((m) => m.ProjectsPage))],
  ["/projects/:slug", page(() => import("./features/public/ProjectDetailPage.js").then((m) => m.ProjectDetailPage))],
  ["/builders/:slug", page(() => import("./features/public/BuilderPage.js").then((m) => m.BuilderPage))],
  ["/about", page(() => import("./features/public/AboutPage.js").then((m) => m.AboutPage))],
  ["/contact", page(() => import("./features/public/ContactPage.js").then((m) => m.ContactPage))],
  ["/news", page(() => import("./features/public/NewsPages.js").then((m) => m.NewsPage))],
  ["/news/:slug", page(() => import("./features/public/NewsPages.js").then((m) => m.ArticlePage))],
  ["/faqs", page(() => import("./features/public/FaqPage.js").then((m) => m.FaqPage))],
  ["/privacy", page(() => import("./features/public/LegalPages.js").then((m) => m.PrivacyPolicyPage))],
  ["/terms", page(() => import("./features/public/LegalPages.js").then((m) => m.TermsPage))],
  ["/design-system", page(() => import("./features/public/DesignSystemPage.js").then((m) => m.DesignSystemPage))],
  ["/lp/:slug", page(() => import("./features/public/ExtensionPages.js").then((m) => m.CampaignLandingPage))],
  ["/share/:token", page(() => import("./features/public/ExtensionPages.js").then((m) => m.FamilySharePage))],
  ["/visit-pass/:visitId", page(() => import("./features/public/VisitPassPage.js").then((m) => m.VisitPassPage))],
];

/** Fetches the code of one public page before it is needed. */
export async function loadPage(pathname: string): Promise<void> {
  if (pathname === "/") await HomeSections.load();
  else await PUBLIC_PAGES.find(([path]) => matchPath(path, pathname))?.[1].load();
}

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
  ["listings", ["listings.view"], ListingsPage],
  ["submissions", ["submissions.review"], SubmissionsPage],
  ["articles", ["articles.manage"], ArticlesPage],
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

/** Old bookmarks and ad links to /home keep their campaign tags. */
function HomeRedirect() {
  return <Navigate to={{ pathname: "/", search: useLocation().search }} replace />;
}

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
      <Route path="/tara-ai" element={<LandingPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<MainLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* The property website is open to everyone */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/home" element={<HomeRedirect />} />
        {PUBLIC_PAGES.map(([path, Page]) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* CRM Auth & Role-Based Dashboards */}
      <Route path="/crm/login" element={<StaffLoginChoicePage />} />
      <Route path="/crm/login/:portal" element={<StaffLoginPage />} />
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

    </Routes>
    </Suspense>
  );
}
