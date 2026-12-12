import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { PlatformRole, WorkspaceRole } from '@prisma/client';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../modules/settings/settings.service';
import { AppError, Forbidden, Unauthorized } from './errors';
import { sha256 } from './crypto';
import { AuthedRequest, IS_PUBLIC, MIN_WORKSPACE_ROLE, NO_ORG, PLATFORM_ROLES, SKIP_SUBSCRIPTION } from './decorators';
import { hasAccess } from './subscription';

export interface AccessPayload {
  sub: string;
  role: PlatformRole;
  sid: string;
  email: string;
  name: string;
}

const RANK: Record<WorkspaceRole, number> = { VIEWER: 1, MANAGER: 2, OWNER: 3 };
const STAFF: PlatformRole[] = ['SUPPORT_ADMIN', 'SUPER_ADMIN'];

/**
 * Single global guard that runs the spec pipeline in order:
 * authentication (JWT or API key) -> platform roles -> organization membership -> workspace role -> subscription.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  private meta<T>(key: string, ctx: ExecutionContext) {
    return this.reflector.getAllAndOverride<T>(key, [ctx.getHandler(), ctx.getClass()]);
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const isPublic = this.meta<boolean>(IS_PUBLIC, ctx);

    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) {
      if (isPublic) return true;
      throw Unauthorized();
    }

    if (token.startsWith('pw_live_')) await this.authenticateApiKey(req, token);
    else {
      try {
        const p = await this.jwt.verifyAsync<AccessPayload>(token, { secret: env().JWT_ACCESS_SECRET });
        req.user = { id: p.sub, email: p.email, name: p.name, platformRole: p.role, sessionId: p.sid };
      } catch {
        if (isPublic) return true;
        throw Unauthorized('TOKEN_EXPIRED', 'Your session has expired. Please log in again.');
      }
    }
    if (isPublic) return true;

    // Maintenance mode: customers can read but not change anything; staff are unaffected.
    if (req.user.platformRole === 'CUSTOMER' && req.method !== 'GET' && (await this.settings.get()).maintenanceMode && !req.path.startsWith('/api/v1/auth/')) {
      throw new AppError('MAINTENANCE', 'Price Monitor is under maintenance. Changes are paused for a few minutes.', 503);
    }

    // Platform roles (admin routes).
    const roles = this.meta<PlatformRole[]>(PLATFORM_ROLES, ctx);
    if (roles?.length) {
      if (!roles.includes(req.user.platformRole)) throw Forbidden();
      return true;
    }
    if (this.meta<boolean>(NO_ORG, ctx)) return true;

    // Organization membership.
    await this.resolveOrganization(req);

    const minRole = this.meta<WorkspaceRole>(MIN_WORKSPACE_ROLE, ctx);
    if (minRole && RANK[req.user.workspaceRole!] < RANK[minRole]) throw Forbidden(`This action needs the ${minRole.toLowerCase()} role.`);
    if (req.user.apiKeyScope === 'READ' && req.method !== 'GET') throw Forbidden('This API key is read-only.');

    // Subscription (RequireSubscription on the frontend mirrors this).
    if (!this.meta<boolean>(SKIP_SUBSCRIPTION, ctx)) {
      const sub = await this.prisma.subscription.findFirst({ where: { organizationId: req.user.organizationId }, orderBy: { createdAt: 'desc' } });
      const grace = (await this.settings.get()).gracePeriodDays;
      if (!sub || !hasAccess(sub, grace)) throw new AppError('SUBSCRIPTION_REQUIRED', 'Your trial or subscription has ended. Choose a plan to continue.', 402);
    }
    return true;
  }

  private async resolveOrganization(req: AuthedRequest) {
    if (req.user.organizationId) return; // API key requests are already bound to one workspace
    const wanted = (req.headers['x-organization-id'] as string | undefined) || undefined;
    const member = await this.prisma.organizationMember.findFirst({
      where: { userId: req.user.id, joinedAt: { not: null }, ...(wanted ? { organizationId: wanted } : {}), organization: { status: { not: 'DELETED' } } },
      include: { organization: { select: { status: true } } },
      orderBy: { createdAt: 'asc' },
    });
    if (!member) {
      if (STAFF.includes(req.user.platformRole)) throw Forbidden('Staff accounts have no workspace. Use the admin panel.');
      throw Forbidden('You are not a member of this workspace.');
    }
    if (member.organization.status === 'SUSPENDED') throw new AppError('ORGANIZATION_SUSPENDED', 'This workspace has been suspended. Please contact support.', 403);
    req.user.organizationId = member.organizationId;
    req.user.workspaceRole = member.role;
  }

  private async authenticateApiKey(req: AuthedRequest, token: string) {
    const key = await this.prisma.apiKey.findUnique({ where: { keyHash: sha256(token) }, include: { organization: true } });
    if (!key || key.revokedAt) throw Unauthorized('INVALID_API_KEY', 'This API key is not valid.');
    if (!(await this.settings.get()).flags.apiAccess) throw Forbidden('API access is currently disabled.');
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: key.createdById } });
    req.user = {
      id: owner.id, email: owner.email, name: owner.fullName, platformRole: 'CUSTOMER',
      organizationId: key.organizationId, workspaceRole: key.scope === 'READ' ? 'VIEWER' : 'MANAGER', apiKeyScope: key.scope,
    };
    void this.prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
}
