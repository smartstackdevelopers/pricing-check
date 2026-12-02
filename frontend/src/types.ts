export type PlatformRole = 'CUSTOMER' | 'SUPPORT_ADMIN' | 'SUPER_ADMIN';
export type WorkspaceRole = 'OWNER' | 'MANAGER' | 'VIEWER';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: PlatformRole;
  workspaceRole: WorkspaceRole;
  organization: string;
  emailVerified: boolean;
  onboarded: boolean;
}

export type ProductStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string;
  imageUrl?: string;
  category: string;
  sellingPrice: number;
  currency: string;
  productUrl?: string;
  targetPrice?: number;
  status: ProductStatus;
  createdAt: string;
}

export interface Competitor {
  id: string;
  name: string;
  websiteUrl: string;
  domain: string;
  notes?: string;
  status: 'ACTIVE' | 'PAUSED';
  supported: boolean;
  createdAt: string;
}

export type Availability = 'IN_STOCK' | 'OUT_OF_STOCK' | 'UNKNOWN';
export type MonitoringStatus = 'PENDING' | 'ACTIVE' | 'FAILING' | 'PAUSED' | 'UNSUPPORTED';
export interface CompetitorProduct {
  id: string;
  productId: string;
  competitorId: string;
  url: string;
  currentPrice: number | null;
  previousPrice: number | null;
  currency: string;
  availability: Availability;
  monitoringStatus: MonitoringStatus;
  lastCheckedAt: string | null;
  lastError?: string;
  consecutiveFailures: number;
  extractionMethod: 'JSON_LD' | 'META' | 'RULE' | 'BROWSER' | '—';
}

export type AlertType = 'PRICE_INCREASE' | 'PRICE_DECREASE' | 'OUT_OF_STOCK' | 'BACK_IN_STOCK' | 'BELOW_TARGET' | 'MONITORING_FAILURE';
export interface Alert {
  id: string;
  type: AlertType;
  productId: string;
  competitorId?: string;
  oldValue?: number;
  newValue?: number;
  changePercent?: number;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AlertSetting {
  type: AlertType;
  inApp: boolean;
  email: boolean;
}

/** Per-product exception to the workspace alert settings. */
export interface AlertOverride {
  productId: string;
  productName: string;
  /** Minimum change for this product; overrides the workspace threshold. */
  threshold: number;
  thresholdType: 'PERCENT' | 'AMOUNT';
  /** No alerts at all for this product. */
  muted: boolean;
}

export type ReportType = 'COMPARISON' | 'COMPETITOR' | 'HISTORY' | 'CHANGES';
export interface Report {
  id: string;
  name: string;
  type: ReportType;
  format: 'CSV' | 'XLSX';
  status: 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
  rows: number;
  createdBy: string;
  createdAt: string;
}

export interface ReportSchedule {
  id: string;
  name: string;
  type: ReportType;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  day: string;
  time: string;
  recipients: string[];
  format: 'CSV' | 'XLSX';
  active: boolean;
  nextRunAt: string;
}

export interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string;
  priceMonthly: number | null;
  priceYearly: number | null;
  productLimit: number | null;
  urlLimit: number | null;
  checkIntervalHours: number;
  historyDays: number | null;
  features: string[];
  popular?: boolean;
  isActive: boolean;
  isPublic: boolean;
  trialDays: number;
  subscribers: number;
}

export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
export interface Subscription {
  planId: string;
  status: SubscriptionStatus;
  cycle: 'MONTHLY' | 'YEARLY';
  currentPeriodEnd: string;
  trialEndsAt?: string;
  cancelAtPeriodEnd: boolean;
  paymentMethod: string;
}

export interface Payment {
  id: string;
  invoiceNumber: string;
  organization: string;
  plan: string;
  amount: number;
  currency: string;
  status: 'PAID' | 'FAILED' | 'REFUNDED' | 'PENDING';
  method: string;
  date: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  status: 'ACTIVE' | 'INVITED';
  joinedAt: string;
}

export interface Session {
  id: string;
  device: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

/* ---------- admin ---------- */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: PlatformRole;
  organization: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
  verified: boolean;
  lastLogin: string;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  owner: string;
  ownerEmail: string;
  plan: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'TRIALING';
  products: number;
  productLimit: number;
  urls: number;
  members: number;
  mrr: number;
  createdAt: string;
  notes?: string;
  /** Staff paused every competitor URL of this organization (POST /admin/organizations/:id/pause-monitoring). */
  monitoringPaused?: boolean;
}

export interface AdminSubscription {
  id: string;
  organization: string;
  plan: string;
  cycle: 'MONTHLY' | 'YEARLY';
  status: SubscriptionStatus;
  periodEnd: string;
  cancelAtPeriodEnd: boolean;
  mrr: number;
  /** Stripe coupon applied by staff, e.g. "LAUNCH20". */
  coupon?: string;
}

export interface Coupon {
  code: string;
  percentOff: number;
  /** How long the discount lasts. */
  duration: 'once' | 'repeating' | 'forever';
  months?: number;
}

export type JobStatus = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed';
export interface Job {
  id: string;
  queue: string;
  url: string;
  domain: string;
  organization: string;
  attempts: number;
  maxAttempts: number;
  status: JobStatus;
  durationMs: number | null;
  createdAt: string;
  error?: string;
  method?: string;
}

export type ErrorCode = 'TIMEOUT' | 'BLOCKED_403' | 'NOT_FOUND_404' | 'PRICE_NOT_FOUND' | 'PARSE_ERROR' | 'INVALID_PRICE' | 'ROBOTS_DISALLOWED';
export interface FailedUrl {
  id: string;
  url: string;
  domain: string;
  organization: string;
  failures: number;
  errorCode: ErrorCode;
  lastAttempt: string;
  status: 'FAILING' | 'UNSUPPORTED' | 'RETRYING';
}

export interface SupportedSite {
  id: string;
  domain: string;
  name: string;
  strategy: 'AUTO' | 'RULE' | 'BROWSER';
  priceSelector: string;
  currencySelector: string;
  availabilitySelector: string;
  requiresJs: boolean;
  rpm: number;
  successRate: number;
  urls: number;
  status: 'ACTIVE' | 'DISABLED';
}

/** The extraction fields of a site rule that are versioned. */
export type SiteRuleFields = Pick<SupportedSite, 'strategy' | 'priceSelector' | 'currencySelector' | 'availabilitySelector' | 'requiresJs' | 'rpm'>;
export interface SiteRuleVersion {
  version: number;
  savedAt: string;
  savedBy: string;
  rule: SiteRuleFields;
}

export interface ActivityLog {
  id: string;
  actor: string;
  actorType: 'USER' | 'STAFF' | 'SYSTEM';
  organization: string;
  action: string;
  entity: string;
  entityId: string;
  ip: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface TicketMessage {
  id: string;
  author: string;
  fromStaff: boolean;
  internal: boolean;
  body: string;
  at: string;
}
export interface Ticket {
  id: string;
  subject: string;
  name: string;
  email: string;
  organization?: string;
  topic: 'Sales' | 'Support' | 'Billing' | 'Enterprise' | 'Bug';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assignee?: string;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scope: 'READ' | 'READ_WRITE';
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ShopifyProduct {
  id: string;
  title: string;
  sku: string;
  productType: string;
  price: number;
  url: string;
}

/** Public, non-secret subset of platform settings that every client needs. */
export interface PlatformStatus {
  maintenanceMode: boolean;
  announcement: string;
  flags: PlatformSettings['flags'];
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  announcement: string;
  workerConcurrency: number;
  domainRpm: number;
  retryCount: number;
  failureThreshold: number;
  userAgent: string;
  respectRobots: boolean;
  fromEmail: string;
  trialDays: number;
  gracePeriodDays: number;
  flags: { team: boolean; analytics: boolean; apiAccess: boolean; shopify: boolean };
}
