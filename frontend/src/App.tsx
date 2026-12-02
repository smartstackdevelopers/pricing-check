import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Spinner } from '@/components/ui';
import PublicLayout from '@/components/layout/PublicLayout';
import AuthLayout from '@/components/layout/AuthLayout';
import AppLayout from '@/components/layout/AppLayout';
import AdminLayout from '@/components/layout/AdminLayout';
import { GuestOnly, RequireAuth, RequireOnboarded, RequireRole, RequireSubscription, RequireWorkspaceRole } from '@/components/layout/guards';
import { RequireFeature } from '@/context/PlatformContext';

const L = (f: () => Promise<{ default: ComponentType }>) => lazy(f);

/* public */
const Home = L(() => import('@/pages/public/Home'));
const About = L(() => import('@/pages/public/About'));
const Company = L(() => import('@/pages/public/Company'));
const Features = L(() => import('@/pages/public/Features'));
const HowItWorks = L(() => import('@/pages/public/HowItWorks'));
const Pricing = L(() => import('@/pages/public/Pricing'));
const Faq = L(() => import('@/pages/public/Faq'));
const Contact = L(() => import('@/pages/public/Contact'));
const Terms = L(() => import('@/pages/public/Legal').then((m) => ({ default: m.Terms })));
const Privacy = L(() => import('@/pages/public/Legal').then((m) => ({ default: m.Privacy })));
const NotFound = L(() => import('@/pages/public/Errors').then((m) => ({ default: m.NotFound })));
const Forbidden = L(() => import('@/pages/public/Errors').then((m) => ({ default: m.Forbidden })));
/* auth */
const Login = L(() => import('@/pages/auth/Login'));
const TwoFactor = L(() => import('@/pages/auth/TwoFactor'));
const Register = L(() => import('@/pages/auth/Register'));
const ForgotPassword = L(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = L(() => import('@/pages/auth/ResetPassword'));
const VerifyEmail = L(() => import('@/pages/auth/VerifyEmail'));
const Onboarding = L(() => import('@/pages/auth/Onboarding'));
/* customer */
const Dashboard = L(() => import('@/pages/app/Dashboard'));
const ProductsList = L(() => import('@/pages/app/products/ProductsList'));
const ProductForm = L(() => import('@/pages/app/products/ProductForm'));
const ProductDetail = L(() => import('@/pages/app/products/ProductDetail'));
const ProductImport = L(() => import('@/pages/app/products/ProductImport'));
const CompetitorsList = L(() => import('@/pages/app/competitors/CompetitorsList'));
const CompetitorDetail = L(() => import('@/pages/app/competitors/CompetitorDetail'));
const Comparison = L(() => import('@/pages/app/Comparison'));
const PriceHistory = L(() => import('@/pages/app/PriceHistory'));
const AlertsCenter = L(() => import('@/pages/app/alerts/AlertsCenter'));
const AlertSettings = L(() => import('@/pages/app/alerts/AlertSettings'));
const Reports = L(() => import('@/pages/app/reports/Reports'));
const ScheduledReports = L(() => import('@/pages/app/reports/ScheduledReports'));
const Analytics = L(() => import('@/pages/app/Analytics'));
const BillingOverview = L(() => import('@/pages/app/billing/BillingOverview'));
const BillingPlans = L(() => import('@/pages/app/billing/Plans'));
const Invoices = L(() => import('@/pages/app/billing/Invoices'));
const Settings = L(() => import('@/pages/app/settings/Settings'));
/* admin */
const AdminOverview = L(() => import('@/pages/admin/Overview'));
const AdminUsers = L(() => import('@/pages/admin/users/Users'));
const AdminUserDetail = L(() => import('@/pages/admin/users/UserDetail'));
const AdminOrgs = L(() => import('@/pages/admin/orgs/Organizations'));
const AdminOrgDetail = L(() => import('@/pages/admin/orgs/OrganizationDetail'));
const AdminSubscriptions = L(() => import('@/pages/admin/Subscriptions'));
const AdminPlans = L(() => import('@/pages/admin/Plans'));
const AdminPayments = L(() => import('@/pages/admin/Payments'));
const AdminMonitoring = L(() => import('@/pages/admin/Monitoring'));
const AdminJobs = L(() => import('@/pages/admin/Jobs'));
const AdminFailedUrls = L(() => import('@/pages/admin/FailedUrls'));
const AdminLogs = L(() => import('@/pages/admin/ActivityLogs'));
const AdminSupport = L(() => import('@/pages/admin/support/Support'));
const AdminTicket = L(() => import('@/pages/admin/support/TicketDetail'));
const AdminSettings = L(() => import('@/pages/admin/Settings'));

const Fallback = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <Spinner className="h-8 w-8" />
  </div>
);

const STAFF = ['SUPER_ADMIN', 'SUPPORT_ADMIN'] as const;

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        {/* Public website */}
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="smart-stack-developers" element={<Company />} />
          <Route path="features" element={<Features />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="faq" element={<Faq />} />
          <Route path="contact" element={<Contact />} />
          <Route path="terms" element={<Terms />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="403" element={<Forbidden />} />
        </Route>

        {/* Auth */}
        <Route element={<AuthLayout />}>
          <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="login/verify" element={<TwoFactor />} />
          <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
          <Route path="reset-password/:token" element={<GuestOnly><ResetPassword /></GuestOnly>} />
          <Route path="verify-email/:token" element={<VerifyEmail />} />
        </Route>
        <Route path="onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />

        {/* Customer dashboard */}
        <Route path="app" element={<RequireAuth><RequireRole roles={['CUSTOMER']}><RequireOnboarded><AppLayout /></RequireOnboarded></RequireRole></RequireAuth>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          {/* Needs an active plan or trial. Billing and settings below stay reachable. */}
          <Route element={<RequireSubscription><Outlet /></RequireSubscription>}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={<ProductsList />} />
          <Route path="products/new" element={<RequireWorkspaceRole roles={['OWNER', 'MANAGER']}><ProductForm /></RequireWorkspaceRole>} />
          <Route path="products/import" element={<RequireWorkspaceRole roles={['OWNER', 'MANAGER']}><ProductImport /></RequireWorkspaceRole>} />
          <Route path="products/:id" element={<ProductDetail />} />
          <Route path="products/:id/edit" element={<RequireWorkspaceRole roles={['OWNER', 'MANAGER']}><ProductForm /></RequireWorkspaceRole>} />
          <Route path="competitors" element={<CompetitorsList />} />
          <Route path="competitors/:id" element={<CompetitorDetail />} />
          <Route path="comparison" element={<Comparison />} />
          <Route path="price-history" element={<PriceHistory />} />
          <Route path="alerts" element={<AlertsCenter />} />
          <Route path="alerts/settings" element={<AlertSettings />} />
          <Route path="reports" element={<Reports />} />
          <Route path="reports/scheduled" element={<ScheduledReports />} />
          <Route path="analytics" element={<RequireFeature flag="analytics"><Analytics /></RequireFeature>} />
          </Route>
          <Route path="billing" element={<RequireWorkspaceRole roles={['OWNER']}><BillingOverview /></RequireWorkspaceRole>} />
          <Route path="billing/plans" element={<RequireWorkspaceRole roles={['OWNER']}><BillingPlans /></RequireWorkspaceRole>} />
          <Route path="billing/invoices" element={<RequireWorkspaceRole roles={['OWNER']}><Invoices /></RequireWorkspaceRole>} />
          <Route path="settings" element={<Navigate to="profile" replace />} />
          <Route path="settings/:tab" element={<Settings />} />
        </Route>

        {/* Super admin dashboard */}
        <Route path="admin" element={<RequireAuth><RequireRole roles={[...STAFF]}><AdminLayout /></RequireRole></RequireAuth>}>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:id" element={<AdminUserDetail />} />
          <Route path="organizations" element={<AdminOrgs />} />
          <Route path="organizations/:id" element={<AdminOrgDetail />} />
          <Route path="subscriptions" element={<AdminSubscriptions />} />
          <Route path="plans" element={<RequireRole roles={['SUPER_ADMIN']}><AdminPlans /></RequireRole>} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="monitoring" element={<AdminMonitoring />} />
          <Route path="jobs" element={<AdminJobs />} />
          <Route path="failed-urls" element={<AdminFailedUrls />} />
          <Route path="supported-sites" element={<AdminFailedUrls />} />
          <Route path="activity-logs" element={<AdminLogs />} />
          <Route path="support" element={<AdminSupport />} />
          <Route path="support/:id" element={<AdminTicket />} />
          <Route path="settings" element={<RequireRole roles={['SUPER_ADMIN']}><AdminSettings /></RequireRole>} />
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
