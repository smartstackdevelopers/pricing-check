import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Length, Matches, Max, Min, ValidateNested } from 'class-validator';
import type { Response } from 'express';
import { AuthUser, CurrentUser, MinRole, OrgId } from '../../common/decorators';
import { ReportsService } from './reports.service';

const TYPES = ['COMPARISON', 'COMPETITOR', 'HISTORY', 'CHANGES'] as const;

class FiltersDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(730) days?: number;
}

class GenerateDto {
  @IsString() @Length(1, 120) name: string;
  @IsIn(TYPES) type: (typeof TYPES)[number];
  @IsIn(['CSV', 'XLSX']) format: 'CSV' | 'XLSX';
  @IsOptional() @IsObject() @ValidateNested() @Type(() => FiltersDto) filters?: FiltersDto;
}

class ScheduleDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @Length(1, 120) name: string;
  @IsIn(TYPES) type: (typeof TYPES)[number];
  @IsIn(['CSV', 'XLSX']) format: 'CSV' | 'XLSX';
  @IsIn(['DAILY', 'WEEKLY', 'MONTHLY']) frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  @IsString() @Length(1, 9) day: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time: string;
  @IsArray() @ArrayMaxSize(20) @IsEmail({}, { each: true }) recipients: string[];
  @IsBoolean() active: boolean;
}

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  list(@OrgId() org: string) {
    return this.reports.list(org);
  }

  @Post()
  generate(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: GenerateDto) {
    return this.reports.generate(org, { id: u.id, name: u.name }, dto);
  }

  @Get('schedules')
  schedules(@OrgId() org: string) {
    return this.reports.schedules(org);
  }

  @Put('schedules') @MinRole('MANAGER')
  saveSchedule(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: ScheduleDto) {
    return this.reports.saveSchedule(org, u.id, dto);
  }

  @Delete('schedules/:id') @MinRole('MANAGER')
  removeSchedule(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.removeSchedule(org, id);
  }

  @Post(':id/regenerate')
  regenerate(@OrgId() org: string, @CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.regenerate(org, id, { id: u.id, name: u.name });
  }

  @Get(':id/download')
  async download(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const f = await this.reports.download(org, id);
    res.setHeader('Content-Type', f.format === 'XLSX' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${f.filename}"`);
    return new StreamableFile(f.buffer);
  }

  @Delete(':id') @MinRole('MANAGER')
  remove(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.remove(org, id);
  }
}
