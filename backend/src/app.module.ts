import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { AccessGuard } from './common/guards';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { env } from './config/env';
import { AccountModule } from './modules/account/account.module';
import { ActivityLogInterceptor } from './modules/activity/activity.service';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { BillingModule } from './modules/billing/billing.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { CoreModule } from './modules/core.module';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { QueueModule } from './modules/queue/queue.service';
import { ReportsModule } from './modules/reports/reports.module';
import { PrismaModule } from './prisma/prisma.service';
import { WorkerModule } from './worker/worker.module';

@Module({})
export class AppModule {
  static register(): DynamicModule {
    return {
      module: AppModule,
      imports: [
        // Global default: 120 requests/minute per IP; auth routes set stricter limits.
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
        PrismaModule,
        QueueModule,
        CoreModule,
        AuthModule,
        AccountModule,
        CatalogModule,
        ReportsModule,
        BillingModule,
        AdminModule,
        ...(env().RUN_WORKERS_IN_API ? [WorkerModule] : []),
      ],
      controllers: [NotificationsController],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AccessGuard },
        // Order matters: Transform is outermost, so the activity log sees the raw result.
        { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
        { provide: APP_INTERCEPTOR, useClass: ActivityLogInterceptor },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
