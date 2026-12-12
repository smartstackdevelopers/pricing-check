import { Module } from '@nestjs/common';
import { PublicController } from '../public/public.controller';
import { BillingController, WebhooksController } from './billing.controller';
import { BillingService } from './billing.service';

@Module({ controllers: [BillingController, WebhooksController, PublicController], providers: [BillingService], exports: [BillingService] })
export class BillingModule {}
