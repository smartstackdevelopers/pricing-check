import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import type { Response } from 'express';
import { AuthUser, CurrentUser, MinRole, OrgId } from '../../common/decorators';
import { paged } from '../../common/interceptors/transform.interceptor';
import { ListQuery } from '../../common/pagination';
import { toCsv, toXlsx } from '../../common/tabular';
import { AddUrlDto, BulkDto, CompetitorDto, IdsDto, ImportDto, ProductDto, StatusDto, UpdateCompetitorDto, UpdateProductDto, ValidateUrlDto } from './catalog.dto';
import { CompetitorProductsService, CompetitorsService } from './competitors.service';
import { InsightsService } from './insights.service';
import { ProductsService } from './products.service';

class ProductListQuery extends ListQuery {
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsIn(['CHEAPEST', 'MIDDLE', 'MOST_EXPENSIVE', 'NO_DATA']) position?: string;
}

class DaysQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(730) days = 30;
}

class LimitQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 10;
}

class ExportQuery {
  @IsOptional() @IsIn(['csv', 'xlsx']) format: 'csv' | 'xlsx' = 'csv';
}

class ValidateQuery {
  @IsOptional() @IsUUID() productId?: string;
}

const PRODUCT_COLUMNS = [
  { key: 'name', header: 'Name', width: 36 },
  { key: 'sku', header: 'SKU', width: 16 },
  { key: 'category', header: 'Category', width: 18 },
  { key: 'sellingPrice', header: 'My price', numFmt: '#,##0.00' },
  { key: 'currency', header: 'Currency' },
  { key: 'targetPrice', header: 'Target price', numFmt: '#,##0.00' },
  { key: 'lowest', header: 'Lowest competitor', numFmt: '#,##0.00' },
  { key: 'highest', header: 'Highest competitor', numFmt: '#,##0.00' },
  { key: 'position', header: 'Position' },
  { key: 'competitorCount', header: 'Competitor URLs' },
  { key: 'status', header: 'Status' },
  { key: 'productUrl', header: 'Product URL', width: 40 },
];

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly cps: CompetitorProductsService,
  ) {}

  @Get()
  async list(@OrgId() org: string, @Query() q: ProductListQuery) {
    const r = await this.products.list(org, q);
    return paged(r.items, q.page, q.limit, r.total);
  }

  @Get('categories')
  categories(@OrgId() org: string) {
    return this.products.categories(org);
  }

  @Get('usage')
  usage(@OrgId() org: string) {
    return this.products.usage(org);
  }

  @Get('export')
  async export(@OrgId() org: string, @Query() q: ExportQuery, @Res({ passthrough: true }) res: Response) {
    const { items } = await this.products.list(org, { page: 1, limit: 100_000 });
    const date = new Date().toISOString().slice(0, 10);
    const file = q.format === 'xlsx' ? await toXlsx([{ name: 'Products', columns: PRODUCT_COLUMNS, rows: items }]) : toCsv(PRODUCT_COLUMNS, items);
    res.setHeader('Content-Type', q.format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="products-${date}.${q.format}"`);
    return new StreamableFile(file);
  }

  @Get(':id')
  get(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.get(org, id);
  }

  @Get(':id/history')
  history(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Query() q: DaysQuery) {
    return this.products.history(org, id, q.days);
  }

  @Get(':id/competitors')
  competitors(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.cps.forProduct(org, id);
  }

  @Post() @MinRole('MANAGER')
  create(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: ProductDto) {
    return this.products.create(org, u.id, dto);
  }

  @Post('import') @MinRole('MANAGER')
  import(@OrgId() org: string, @CurrentUser() u: AuthUser, @Body() dto: ImportDto) {
    return this.products.import(org, u.id, dto.rows);
  }

  @Post('bulk') @MinRole('MANAGER')
  bulk(@OrgId() org: string, @Body() dto: BulkDto) {
    return this.products.bulk(org, dto);
  }

  @Post('delete') @MinRole('MANAGER')
  removeMany(@OrgId() org: string, @Body() dto: IdsDto) {
    return this.products.remove(org, dto.ids);
  }

  @Patch(':id') @MinRole('MANAGER')
  update(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(org, id, dto);
  }

  @Delete(':id') @MinRole('MANAGER')
  remove(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.products.remove(org, [id]);
  }

  @Post(':id/competitors') @MinRole('MANAGER')
  addUrl(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AddUrlDto) {
    return this.cps.add(org, id, dto.competitorId, dto.url);
  }
}

@ApiTags('competitors')
@ApiBearerAuth()
@Controller('competitors')
export class CompetitorsController {
  constructor(
    private readonly competitors: CompetitorsService,
    private readonly cps: CompetitorProductsService,
  ) {}

  @Get()
  list(@OrgId() org: string, @Query() q: ListQuery) {
    return this.competitors.list(org, q.search);
  }

  @Get(':id')
  get(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.competitors.get(org, id);
  }

  @Get(':id/products')
  products(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.cps.forCompetitor(org, id);
  }

  @Post() @MinRole('MANAGER')
  create(@OrgId() org: string, @Body() dto: CompetitorDto) {
    return this.competitors.create(org, dto);
  }

  @Patch(':id') @MinRole('MANAGER')
  update(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCompetitorDto) {
    return this.competitors.update(org, id, dto);
  }

  @Delete(':id') @MinRole('MANAGER')
  remove(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.competitors.remove(org, id);
  }
}

@ApiTags('competitor-products')
@ApiBearerAuth()
@Controller('competitor-products')
export class CompetitorProductsController {
  constructor(private readonly cps: CompetitorProductsService) {}

  @Post('validate') @MinRole('MANAGER')
  validate(@OrgId() org: string, @Body() dto: ValidateUrlDto, @Query() q: ValidateQuery) {
    return this.cps.validate(org, dto.url, dto.productId ?? q.productId);
  }

  @Patch(':id') @MinRole('MANAGER')
  setStatus(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: StatusDto) {
    return this.cps.setStatus(org, id, dto.status);
  }

  @Delete(':id') @MinRole('MANAGER')
  remove(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.cps.remove(org, id);
  }

  @Post(':id/check-now') @MinRole('MANAGER')
  checkNow(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.cps.checkNow(org, id);
  }

  @Get(':id/checks')
  checks(@OrgId() org: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.cps.checkHistory(org, id);
  }
}

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller()
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('dashboard/summary')
  summary(@OrgId() org: string) {
    return this.insights.summary(org);
  }

  @Get('dashboard/trends')
  trends(@OrgId() org: string, @Query() q: DaysQuery) {
    return this.insights.trends(org, q.days);
  }

  @Get('dashboard/recent-changes')
  recent(@OrgId() org: string, @Query() q: LimitQuery) {
    return this.insights.recentChanges(org, q.limit);
  }

  @Get('comparison')
  matrix(@OrgId() org: string) {
    return this.insights.matrix(org);
  }

  @Get('analytics/overview')
  analytics(@OrgId() org: string, @Query() q: DaysQuery) {
    return this.insights.analytics(org, q.days);
  }
}
