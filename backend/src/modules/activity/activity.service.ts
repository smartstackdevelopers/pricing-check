import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { ActorType } from '@prisma/client';
import { tap } from 'rxjs';
import type { AuthedRequest } from '../../common/decorators';
import { PrismaService } from '../../prisma/prisma.service';

export interface LogInput {
  actorUserId?: string | null;
  actorType: ActorType;
  organizationId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class ActivityService {
  private readonly logger = new Logger('Activity');
  constructor(private readonly prisma: PrismaService) {}

  /** Fire-and-forget: an audit write must never break the request. */
  log(input: LogInput) {
    void this.prisma.activityLog
      .create({ data: { ...input, metadata: (input.metadata ?? {}) as object } })
      .catch((e: Error) => this.logger.warn(`activity log failed: ${e.message}`));
  }
}

const SKIP = [/^\/api\/v1\/auth\/(refresh|login|2fa)/, /^\/api\/v1\/webhooks\//];

/**
 * Records every successful POST/PATCH/PUT/DELETE as an activity log entry (spec ActivityLogModule).
 * Action names follow "<entity>.<verb>", e.g. products.created.
 */
@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  constructor(private readonly activity: ActivityService) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) || SKIP.some((r) => r.test(req.path))) return next.handle();
    return next.handle().pipe(
      tap((result) => {
        const u = req.user;
        if (!u) return;
        const parts = req.path.replace(/^\/api\/v1\//, '').split('/').filter(Boolean);
        const admin = parts[0] === 'admin';
        const entity = (admin ? parts[1] : parts[0]) ?? 'unknown';
        const idPart = parts.find((p) => /^[0-9a-f-]{36}$/i.test(p));
        const last = parts.at(-1)!;
        // POST /products -> created; POST /products/bulk or /competitor-products/:id/check-now -> bulk / check-now
        const isAction = last !== entity && last !== idPart;
        const verb = req.method === 'DELETE' ? 'deleted' : req.method === 'POST' ? (isAction ? last : 'created') : isAction ? last : 'updated';
        const resultId = (result as { id?: string } | null)?.id;
        this.activity.log({
          actorUserId: u.id,
          actorType: u.platformRole === 'CUSTOMER' ? 'USER' : 'STAFF',
          organizationId: u.organizationId ?? null,
          action: `${entity}.${verb}`,
          entityType: entity,
          entityId: idPart ?? resultId ?? null,
          metadata: { method: req.method, path: req.path, body: redact(req.body) },
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'] ?? null,
        });
      }),
    );
  }
}

function redact(body: unknown) {
  if (!body || typeof body !== 'object') return body ?? null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    out[k] = /password|token|secret|code|card/i.test(k) ? '[redacted]' : v;
  }
  return out;
}
