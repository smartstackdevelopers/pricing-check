import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ActivityService } from './activity/activity.service';
import { MailService } from './mail/mail.service';
import { SettingsService } from './settings/settings.service';
import { StorageService } from './storage/storage.service';
import { PlanLimitsService } from './billing/plan-limits.service';

/** Shared services every feature module can inject. */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [SettingsService, MailService, ActivityService, StorageService, PlanLimitsService],
  exports: [JwtModule, SettingsService, MailService, ActivityService, StorageService, PlanLimitsService],
})
export class CoreModule {}
