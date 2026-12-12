import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** ?page=1&limit=20 (max 100) &sort=createdAt:desc &search=term (spec §10). */
export class ListQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;

  @IsOptional() @IsString()
  search?: string;

  @IsOptional() @IsString()
  sort?: string;

  @IsOptional() @IsString()
  status?: string;
}

export const skipTake = (q: { page: number; limit: number }) => ({ skip: (q.page - 1) * q.limit, take: q.limit });

/** "createdAt:desc" -> { createdAt: 'desc' } restricted to allowed fields. */
export function orderBy(sort: string | undefined, allowed: string[], fallback: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' }) {
  if (!sort) return fallback;
  const [field, dir] = sort.split(':');
  if (!field || !allowed.includes(field)) return fallback;
  return { [field]: dir === 'asc' ? 'asc' : 'desc' } as Record<string, 'asc' | 'desc'>;
}

export class RangeQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(730)
  days = 30;

  @IsOptional() @IsIn(['day', 'week', 'month'])
  interval?: 'day' | 'week' | 'month';
}
