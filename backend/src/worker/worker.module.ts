import { Module } from '@nestjs/common';
import { CatalogModule } from '../modules/catalog/catalog.module';
import { CoreModule } from '../modules/core.module';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { QueueModule } from '../modules/queue/queue.service';
import { ReportsModule } from '../modules/reports/reports.module';
import { PrismaModule } from '../prisma/prisma.service';
import { WorkersService } from './workers.service';

@Module({
  imports: [PrismaModule, QueueModule, CoreModule, CatalogModule, ReportsModule],
  providers: [WorkersService, NotificationsService],
  exports: [WorkersService],
})
export class WorkerModule {}
