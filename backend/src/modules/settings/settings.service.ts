import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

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

export const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Price Monitor',
  supportEmail: 'support@smartstackdevelopers.com',
  maintenanceMode: false,
  announcement: '',
  workerConcurrency: 10,
  domainRpm: 10,
  retryCount: 3,
  failureThreshold: 5,
  userAgent: 'PriceMonitorBot/1.0 (+https://smartstackdevelopers.com/bot)',
  respectRobots: true,
  fromEmail: 'no-reply@smartstackdevelopers.com',
  trialDays: 14,
  gracePeriodDays: 7,
  flags: { team: true, analytics: true, apiAccess: false, shopify: false },
};

const KEY = 'platform';
const TTL_MS = 30_000;

/** Platform configuration stored as one JSON row in platform_settings, cached for 30 s. */
@Injectable()
export class SettingsService {
  private cache: { value: PlatformSettings; at: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<PlatformSettings> {
    if (this.cache && Date.now() - this.cache.at < TTL_MS) return this.cache.value;
    const row = await this.prisma.platformSetting.findUnique({ where: { key: KEY } });
    const stored = (row?.value ?? {}) as Partial<PlatformSettings>;
    const value = { ...DEFAULT_SETTINGS, ...stored, flags: { ...DEFAULT_SETTINGS.flags, ...(stored.flags ?? {}) } };
    this.cache = { value, at: Date.now() };
    return value;
  }

  async save(patch: Partial<PlatformSettings>, updatedById?: string) {
    const value = { ...(await this.get()), ...patch } as PlatformSettings;
    await this.prisma.platformSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: value as object, updatedById },
      update: { value: value as object, updatedById },
    });
    this.cache = { value, at: Date.now() };
    return value;
  }

  /** Public subset (GET /platform/status) — never exposes internal settings. */
  async status() {
    const s = await this.get();
    return { maintenanceMode: s.maintenanceMode, announcement: s.announcement, flags: s.flags, platformName: s.platformName };
  }
}
