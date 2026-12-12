import { Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, Body } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { IsIn, IsUUID } from 'class-validator';
import type { Request } from 'express';
import { AllowWithoutSubscription, MinRole, OrgId, Public } from '../../common/decorators';
import { BillingService } from './billing.service';

class ChangePlanDto {
  @IsUUID() planId: string;
  @IsIn(['MONTHLY', 'YEARLY']) cycle: 'MONTHLY' | 'YEARLY';
}

@ApiTags('billing')
@ApiBearerAuth()
@Controller('billing')
@AllowWithoutSubscription()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('plans')
  plans() {
    return this.billing.plans(false);
  }

  @Get('subscription')
  subscription(@OrgId() org: string) {
    return this.billing.subscription(org);
  }

  @Get('payments')
  payments(@OrgId() org: string) {
    return this.billing.payments(org);
  }

  @Post('change-plan') @MinRole('OWNER')
  change(@OrgId() org: string, @Body() dto: ChangePlanDto) {
    return this.billing.changePlan(org, dto.planId, dto.cycle);
  }

  @Post('checkout') @MinRole('OWNER')
  checkout(@OrgId() org: string, @Body() dto: ChangePlanDto) {
    return this.billing.changePlan(org, dto.planId, dto.cycle);
  }

  @Post('cancel') @MinRole('OWNER')
  cancel(@OrgId() org: string) {
    return this.billing.cancel(org);
  }

  @Post('resume') @MinRole('OWNER')
  resume(@OrgId() org: string) {
    return this.billing.resume(org);
  }

  @Post('portal') @MinRole('OWNER')
  portal(@OrgId() org: string) {
    return this.billing.portal(org);
  }

  @Post('payments/:id/retry') @MinRole('OWNER')
  retry(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.billing.retryPayment(org, id);
  }
}

@Controller('webhooks')
@SkipThrottle()
export class WebhooksController {
  constructor(private readonly billing: BillingService) {}

  @Public() @Post('stripe') @HttpCode(200) @ApiExcludeEndpoint()
  stripe(@Req() req: Request & { rawBody?: Buffer }, @Headers('stripe-signature') sig?: string) {
    return this.billing.webhook(req.rawBody ?? Buffer.alloc(0), sig);
  }
}
