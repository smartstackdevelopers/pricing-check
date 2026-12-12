import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { map } from 'rxjs';

export interface Paged<T> {
  __paged: true;
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export const paged = <T>(items: T[], page: number, limit: number, total: number): Paged<T> => ({ __paged: true, items, page, limit, total });

/**
 * Wraps every successful response as { data, meta? } (spec §10).
 * Prisma Decimals become plain numbers so the frontend can do arithmetic directly.
 */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((value) => {
        if (value instanceof StreamableFile || Buffer.isBuffer(value)) return value;
        if (value && typeof value === 'object' && (value as Paged<unknown>).__paged) {
          const p = value as Paged<unknown>;
          return { data: serialize(p.items), meta: { page: p.page, limit: p.limit, total: p.total, totalPages: Math.max(1, Math.ceil(p.total / p.limit)) } };
        }
        return { data: serialize(value ?? null) };
      }),
    );
  }
}

export function serialize(v: unknown): unknown {
  if (v === null || v === undefined) return v ?? null;
  if (v instanceof Prisma.Decimal) return v.toNumber();
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'bigint') return Number(v);
  if (Array.isArray(v)) return v.map(serialize);
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (k === 'passwordHash' || k === 'mfaSecret' || k === 'mfaRecoveryHashes' || k === 'keyHash' || k === 'tokenHash' || k === 'inviteTokenHash') continue;
      out[k] = serialize(val);
    }
    return out;
  }
  return v;
}
