import { Module } from '@nestjs/common';
import { AlertsController } from '../alerts/alerts.controller';
import { AlertsService } from '../alerts/alerts.service';
import { MonitoringService } from '../monitoring/monitoring.service';
import { CompetitorProductsController, CompetitorsController, InsightsController, ProductsController } from './catalog.controller';
import { CompetitorProductsService, CompetitorsService } from './competitors.service';
import { InsightsService } from './insights.service';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController, CompetitorsController, CompetitorProductsController, InsightsController, AlertsController],
  providers: [ProductsService, CompetitorsService, CompetitorProductsService, InsightsService, MonitoringService, AlertsService],
  exports: [ProductsService, InsightsService, MonitoringService, AlertsService],
})
export class CatalogModule {}
