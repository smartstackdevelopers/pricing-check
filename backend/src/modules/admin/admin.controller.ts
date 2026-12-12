import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsObject, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { AuthUser, CurrentUser, PlatformRoles } from '../../common/decorators';
import { AdminService } from './admin.service';

const STAFF = ['SUPPORT_ADMIN', 'SUPER_ADMIN'] as const;
const SUPER = ['SUPER_ADMIN'] as const;

class SearchQuery {
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() status?: string;
}
class UserStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED']) status: 'ACTIVE' | 'SUSPENDED';
}
class StaffDto {
  @IsString() @Length(2, 100) name: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)) @IsEmail() email: string;
  @IsIn(['SUPPORT_ADMIN', 'SUPER_ADMIN']) role: 'SUPPORT_ADMIN' | 'SUPER_ADMIN';
}
class UserActionDto {
  @IsIn(['resend-verification', 'reset-password', 'revoke-sessions', 'reset-2fa']) action: 'resend-verification' | 'reset-password' | 'revoke-sessions' | 'reset-2fa';
}
class OrgUpdateDto {
  @IsOptional() @IsString() @Length(2, 120) name?: string;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string;
  @IsOptional() @IsIn(['ACTIVE', 'SUSPENDED']) status?: 'ACTIVE' | 'SUSPENDED';
  @IsOptional() @IsBoolean() monitoringPaused?: boolean;
  @IsOptional() @IsObject() customLimits?: Record<string, number | null> | null;
}
class CouponDto {
  @IsString() @Length(2, 60) code: string;
}
class CancelDto {
  @IsIn(['now', 'period_end']) when: 'now' | 'period_end';
}
class SubUpdateDto {
  @IsOptional() @IsUUID() planId?: string;
  @IsOptional() @IsIn(['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED']) status?: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
  @IsOptional() @IsString() trialEndsAt?: string;
  @IsOptional() @IsString() periodEnd?: string;
  @IsOptional() @IsIn(['MONTHLY', 'YEARLY']) cycle?: 'MONTHLY' | 'YEARLY';
}
class IdsDto {
  @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) ids: string[];
}
class JobActionDto extends IdsDto {
  @IsIn(['retry', 'remove']) action: 'retry' | 'remove';
}
class FailedActionDto extends IdsDto {
  @IsIn(['retry', 'unsupported']) action: 'retry' | 'unsupported';
}
class ArchiveDto {
  @IsBoolean() archived: boolean;
}
class PlanDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @Length(2, 60) name: string;
  @Matches(/^[a-z0-9-]{2,40}$/) slug: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) priceMonthly: number | null;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) priceYearly: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) productLimit: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) urlLimit: number | null;
  @Type(() => Number) @IsNumber() @Min(1) @Max(168) checkIntervalHours: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(7) historyDays: number | null;
  @IsArray() @IsString({ each: true }) features: string[];
  @IsOptional() @IsBoolean() popular?: boolean;
  @IsBoolean() isActive: boolean;
  @IsBoolean() isPublic: boolean;
  @Type(() => Number) @IsInt() @Min(0) @Max(90) trialDays: number;
  @IsOptional() @IsString() stripePriceMonthlyId?: string;
  @IsOptional() @IsString() stripePriceYearlyId?: string;
}
class SiteDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @Length(3, 200) domain: string;
  @IsString() @Length(1, 120) name: string;
  @IsIn(['AUTO', 'RULE', 'BROWSER']) strategy: 'AUTO' | 'RULE' | 'BROWSER';
  @IsString() @MaxLength(500) priceSelector: string;
  @IsString() @MaxLength(500) currencySelector: string;
  @IsString() @MaxLength(500) availabilitySelector: string;
  @IsBoolean() requiresJs: boolean;
  @Type(() => Number) @IsInt() @Min(1) @Max(120) rpm: number;
  @IsIn(['ACTIVE', 'DISABLED']) status: 'ACTIVE' | 'DISABLED';
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
class TestRuleDto {
  @IsString() @MaxLength(2000) url: string;
}
class ReplyDto {
  @IsString() @Length(1, 10000) body: string;
  @IsOptional() @IsBoolean() internal?: boolean;
}
class TicketUpdateDto {
  @IsOptional() @IsIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']) status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  @IsOptional() @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']) priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  @IsOptional() @IsUUID() assigneeId?: string | null;
}
class FlagsDto {
  @IsBoolean() team: boolean;
  @IsBoolean() analytics: boolean;
  @IsBoolean() apiAccess: boolean;
  @IsBoolean() shopify: boolean;
}
class SettingsDto {
  @IsOptional() @IsString() @Length(2, 60) platformName?: string;
  @IsOptional() @IsEmail() supportEmail?: string;
  @IsOptional() @IsBoolean() maintenanceMode?: boolean;
  @IsOptional() @IsString() @MaxLength(500) announcement?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) workerConcurrency?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(120) domainRpm?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10) retryCount?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) failureThreshold?: number;
  @IsOptional() @IsString() @Length(5, 200) userAgent?: string;
  @IsOptional() @IsBoolean() respectRobots?: boolean;
  @IsOptional() @IsEmail() fromEmail?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(90) trialDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(60) gracePeriodDays?: number;
  @IsOptional() @ValidateNested() @Type(() => FlagsDto) flags?: FlagsDto;
}
class LogsQuery {
  @IsOptional() @IsUUID() organizationId?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(2000) limit = 500;
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@PlatformRoles(...STAFF)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /* overview */
  @Get('overview') overview() { return this.admin.overview(); }

  /* users */
  @Get('users') users(@Query() q: SearchQuery) { return this.admin.users(q.search); }
  @Get('users/:id') user(@Param('id', ParseUUIDPipe) id: string) { return this.admin.user(id); }
  @Patch('users/:id/status') userStatus(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UserStatusDto) { return this.admin.setUserStatus(u.id, id, dto.status); }
  @Post('users/:id/actions') userAction(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UserActionDto) { return this.admin.userAction(id, dto.action); }
  @Post('staff') @PlatformRoles(...SUPER) staff(@Body() dto: StaffDto) { return this.admin.createStaff(dto); }
  @Delete('users/:id') @PlatformRoles(...SUPER) deleteUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.admin.deleteUser(u.id, id); }

  /* organizations */
  @Get('organizations') organizations() { return this.admin.organizations(); }
  @Get('organizations/:id') organization(@Param('id', ParseUUIDPipe) id: string) { return this.admin.organization(id); }
  @Patch('organizations/:id') updateOrganization(@Param('id', ParseUUIDPipe) id: string, @Body() dto: OrgUpdateDto) { return this.admin.updateOrganization(id, dto); }
  @Post('organizations/:id/pause-monitoring') pause(@Param('id', ParseUUIDPipe) id: string) { return this.admin.updateOrganization(id, { monitoringPaused: true }); }
  @Post('organizations/:id/resume-monitoring') resume(@Param('id', ParseUUIDPipe) id: string) { return this.admin.updateOrganization(id, { monitoringPaused: false }); }

  /* subscriptions & coupons (money: Super Admin) */
  @Get('subscriptions') subscriptions() { return this.admin.subscriptions(); }
  @Get('coupons') coupons() { return this.admin.coupons(); }
  @Post('subscriptions/:id/coupon') @PlatformRoles(...SUPER) coupon(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CouponDto) { return this.admin.applyCoupon(id, dto.code); }
  @Delete('subscriptions/:id/coupon') @PlatformRoles(...SUPER) removeCoupon(@Param('id', ParseUUIDPipe) id: string) { return this.admin.removeCoupon(id); }
  @Post('subscriptions/:id/cancel') @PlatformRoles(...SUPER) cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelDto) { return this.admin.cancelSubscription(id, dto.when); }
  @Patch('subscriptions/:id') @PlatformRoles(...SUPER) updateSub(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SubUpdateDto) { return this.admin.updateSubscription(id, dto); }

  /* plans */
  @Get('plans') plans() { return this.admin.plans(); }
  @Put('plans') @PlatformRoles(...SUPER) savePlan(@Body() dto: PlanDto) { return this.admin.savePlan(dto); }
  @Patch('plans/order') @PlatformRoles(...SUPER) order(@Body() dto: IdsDto) { return this.admin.reorderPlans(dto.ids); }
  @Patch('plans/:id/archive') @PlatformRoles(...SUPER) archive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ArchiveDto) { return this.admin.setPlanArchived(id, dto.archived); }

  /* payments */
  @Get('payments') payments() { return this.admin.payments(); }
  @Post('payments/:id/refund') @PlatformRoles(...SUPER) refund(@Param('id', ParseUUIDPipe) id: string) { return this.admin.refund(id); }

  /* monitoring */
  @Get('monitoring') monitoring() { return this.admin.monitoringStats(); }
  @Get('jobs') jobs(@Query() q: SearchQuery) { return this.admin.jobs(q.status); }
  @Post('jobs/actions') jobAction(@Body() dto: JobActionDto) { return this.admin.jobAction(dto.ids, dto.action); }
  @Get('failed-urls') failedUrls() { return this.admin.failedUrls(); }
  @Post('failed-urls/actions') failedAction(@Body() dto: FailedActionDto) { return this.admin.failedUrlAction(dto.ids, dto.action); }

  /* supported sites */
  @Get('sites') sites() { return this.admin.sites(); }
  @Put('sites') saveSite(@CurrentUser() u: AuthUser, @Body() dto: SiteDto) { return this.admin.saveSite(u.name, dto); }
  @Get('sites/:id/versions') versions(@Param('id', ParseUUIDPipe) id: string) { return this.admin.siteVersions(id); }
  @Delete('sites/:id') @PlatformRoles(...SUPER) deleteSite(@Param('id', ParseUUIDPipe) id: string) { return this.admin.deleteSite(id); }
  @Post('sites/test') testRule(@Body() dto: TestRuleDto) { return this.admin.testRule(dto.url); }

  /* logs */
  @Get('logs') logs(@Query() q: LogsQuery) {
    return this.admin.logs({ ...(q.organizationId ? { organizationId: q.organizationId } : {}), ...(q.action ? { action: { contains: q.action } } : {}) }, q.limit);
  }

  /* support */
  @Get('tickets') tickets(@Query() q: SearchQuery) { return this.admin.tickets(q.status); }
  @Get('tickets/:id') ticket(@Param('id', ParseUUIDPipe) id: string) { return this.admin.ticket(id); }
  @Post('tickets/:id/messages') reply(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReplyDto) { return this.admin.reply(id, { id: u.id, name: u.name }, dto.body, !!dto.internal); }
  @Patch('tickets/:id') updateTicket(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TicketUpdateDto) { return this.admin.updateTicket(id, dto); }

  /* platform settings */
  @Get('settings') settings() { return this.admin.settingsGet(); }
  @Put('settings') @PlatformRoles(...SUPER) saveSettings(@CurrentUser() u: AuthUser, @Body() dto: SettingsDto) { return this.admin.settingsSave(dto, u.id); }
}
