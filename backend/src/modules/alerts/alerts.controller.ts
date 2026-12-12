import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, IsUUID, Matches, Min, ValidateNested } from 'class-validator';
import { MinRole, OrgId } from '../../common/decorators';
import { ListQuery } from '../../common/pagination';
import { paged } from '../../common/interceptors/transform.interceptor';
import { ALERT_TYPES, AlertsService } from './alerts.service';

class AlertListQuery extends ListQuery {
  @IsOptional() @IsIn(ALERT_TYPES) type?: (typeof ALERT_TYPES)[number];
  @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean() unread?: boolean;
  @IsOptional() @IsUUID() productId?: string;
}

class ReadDto {
  @IsOptional() @IsBoolean() isRead?: boolean;
}

class RuleDto {
  @IsIn(ALERT_TYPES) type: (typeof ALERT_TYPES)[number];
  @IsBoolean() inApp: boolean;
  @IsBoolean() email: boolean;
}

class OverrideDto {
  @IsUUID() productId: string;
  @Type(() => Number) @IsNumber() @Min(0) threshold: number;
  @IsIn(['PERCENT', 'AMOUNT']) thresholdType: 'PERCENT' | 'AMOUNT';
  @IsBoolean() muted: boolean;
}

class SettingsDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => RuleDto) rules: RuleDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => OverrideDto) overrides?: OverrideDto[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) threshold?: number;
  @IsOptional() @IsIn(['PERCENT', 'AMOUNT']) thresholdType?: 'PERCENT' | 'AMOUNT';
  @IsOptional() @IsIn(['INSTANT', 'DIGEST']) emailMode?: 'INSTANT' | 'DIGEST';
  @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) digestTime?: string;
}

@ApiTags('alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  async list(@OrgId() org: string, @Query() q: AlertListQuery) {
    const r = await this.alerts.list(org, q);
    return paged(r.items, q.page, q.limit, r.total);
  }

  @Get('unread-count')
  unread(@OrgId() org: string) {
    return this.alerts.unreadCount(org);
  }

  @Patch(':id/read')
  read(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReadDto) {
    return this.alerts.markRead(org, id, dto.isRead ?? true);
  }

  @Post('read-all')
  readAll(@OrgId() org: string) {
    return this.alerts.markAllRead(org);
  }

  @Get('settings')
  settings(@OrgId() org: string) {
    return this.alerts.settings(org);
  }

  @Put('settings') @MinRole('MANAGER')
  save(@OrgId() org: string, @Body() dto: SettingsDto) {
    return this.alerts.saveSettings(org, dto);
  }
}
