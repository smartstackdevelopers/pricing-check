import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNumber, IsOptional, IsString, IsUrl, IsUUID, Length, MaxLength, Min, ValidateNested,
} from 'class-validator';

const url = { require_protocol: true, protocols: ['http', 'https'] };

export class ProductDto {
  @IsString() @Length(1, 200) name: string;
  @IsString() @Length(1, 80) sku: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsUrl(url) @MaxLength(1000) imageUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) sellingPrice: number;
  @IsOptional() @IsString() @Length(3, 3) currency?: string;
  @IsOptional() @IsUrl(url) @MaxLength(2000) productUrl?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) targetPrice?: number;
  @IsOptional() @IsIn(['ACTIVE', 'PAUSED', 'ARCHIVED']) status?: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
}

export class UpdateProductDto {
  @IsOptional() @IsString() @Length(1, 200) name?: string;
  @IsOptional() @IsString() @Length(1, 80) sku?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsUrl(url) @MaxLength(1000) imageUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) sellingPrice?: number;
  @IsOptional() @IsString() @Length(3, 3) currency?: string;
  @IsOptional() @IsUrl(url) @MaxLength(2000) productUrl?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) targetPrice?: number | null;
  @IsOptional() @IsIn(['ACTIVE', 'PAUSED', 'ARCHIVED']) status?: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
}

export class IdsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @IsUUID('4', { each: true }) ids: string[];
}

export class BulkDto extends IdsDto {
  @IsIn(['PAUSE', 'RESUME', 'CATEGORY', 'ARCHIVE', 'DELETE']) action: 'PAUSE' | 'RESUME' | 'CATEGORY' | 'ARCHIVE' | 'DELETE';
  @IsOptional() @IsString() @MaxLength(80) category?: string;
}

export class ImportDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(5000) @ValidateNested({ each: true }) @Type(() => ProductDto) rows: ProductDto[];
}

export class CompetitorDto {
  @IsString() @Length(1, 120) name: string;
  @IsUrl(url) websiteUrl: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsUrl(url) logoUrl?: string;
}

export class UpdateCompetitorDto {
  @IsOptional() @IsString() @Length(1, 120) name?: string;
  @IsOptional() @IsUrl(url) websiteUrl?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsIn(['ACTIVE', 'PAUSED']) status?: 'ACTIVE' | 'PAUSED';
}

export class ValidateUrlDto {
  @IsString() @MaxLength(2000) url: string;
  @IsOptional() @IsUUID() productId?: string;
}

export class AddUrlDto {
  @IsUUID() competitorId: string;
  @IsString() @MaxLength(2000) url: string;
}

export class StatusDto {
  @IsIn(['ACTIVE', 'PAUSED']) status: 'ACTIVE' | 'PAUSED';
}
