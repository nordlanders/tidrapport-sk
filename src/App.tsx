import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { useSessionTimeout } from "@/hooks/useSessionTimeout";
import Auth from "./pages/Auth";
import TimePage from "./pages/TimePage";
import { Index } from "./pages/Index";

import PortfolioPage from "./pages/PortfolioPage";
import ReportsPage from "./pages/ReportsPage";
import ApprovalsPage from "./pages/ApprovalsPage";
import ProjectsPage from "./pages/ProjectsPage";
import CustomersPage from "./pages/CustomersPage";
import UsersPage from "./pages/UsersPage";
import OrganizationsPage from "./pages/OrganizationsPage";
import ActivitiesPage from "./pages/ActivitiesPage";
import AbsencePage from "./pages/AbsencePage";
import TimeTypesPage from "./pages/TimeTypesPage";
import BridgeDaysPage from "./pages/BridgeDaysPage";
import HelpPage from "./pages/HelpPage";
import AdminAdjustPage from "./pages/AdminAdjustPage";
import AdminHistoryPage from "./pages/AdminHistoryPage";
import AdminBillingExportPage from "./pages/AdminBillingExportPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { DeputiesPage } from "./pages/DeputiesPage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { ObjectsPage } from "./pages/ObjectsPage";
import { TeamsPage } from "./pages/TeamsPage";
import { ObjectActivitiesPage } from "./pages/object-activities-page";
import { EmailSettingsPage } from "./pages/email-settings-page";
import { HourlyRatesPage } from "./pages/hourly-rates-page";
import { ServiceTypeMappingsPage } from "./pages/service-type-mappings-page";
import { ActivityTypesPage } from "./pages/activity-types-page";
import MonthlyApprovalPage from "./pages/monthly-approval-page";
import NotFound from "./pages/NotFound";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import { ChooseOrganizationPage } from "./pages/ChooseOrganizationPage";

const queryClient = new QueryClient();

function SessionManager() {
  useSessionTimeout();
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <SessionManager />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/choose-organization" element={<ChooseOrganizationPage />} />
            <Route path="/time" element={<TimePage />} />
            
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/reports/monthly-approval" element={<MonthlyApprovalPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/admin/approvals" element={<ApprovalsPage />} />
            <Route path="/admin/projects" element={<ProjectsPage />} />
            <Route path="/admin/customers" element={<CustomersPage />} />
            <Route path="/admin/users" element={<UsersPage />} />
            <Route path="/admin/organizations" element={<OrganizationsPage />} />
            <Route path="/admin/activities" element={<ActivitiesPage />} />
            <Route path="/admin/absence" element={<AbsencePage />} />
            <Route path="/admin/time-types" element={<TimeTypesPage />} />
            <Route path="/admin/bridge-days" element={<BridgeDaysPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/admin/help" element={<Navigate to="/help?manual=admin" replace />} />
            <Route path="/admin/adjust" element={<AdminAdjustPage />} />
            <Route path="/admin/history" element={<AdminHistoryPage />} />
            <Route path="/admin/billing-export" element={<AdminBillingExportPage />} />
            <Route path="/admin/audit-log" element={<AuditLogPage />} />
            <Route path="/admin/deputies" element={<DeputiesPage />} />
            <Route path="/admin/employees" element={<EmployeesPage />} />
            <Route path="/admin/objects" element={<ObjectsPage />} />
            <Route path="/admin/teams" element={<TeamsPage />} />
            <Route path="/admin/object-activities" element={<ObjectActivitiesPage />} />
            <Route path="/admin/email-settings" element={<EmailSettingsPage />} />
            <Route path="/admin/hourly-rates" element={<HourlyRatesPage />} />
            <Route path="/admin/service-type-mappings" element={<ServiceTypeMappingsPage />} />
            <Route path="/admin/activity-types" element={<ActivityTypesPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
