import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PlatformRole, WorkspaceRole } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  /** Set by OrgGuard for customer routes. */
  organizationId?: string;
  workspaceRole?: WorkspaceRole;
  /** Present when the request was made with an API key instead of a session. */
  apiKeyScope?: 'READ' | 'READ_WRITE';
  sessionId?: string;
}

export type AuthedRequest = Request & { user: AuthUser };

/** Route needs no login. */
export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Platform roles allowed (staff routes). */
export const PLATFORM_ROLES = 'platformRoles';
export const PlatformRoles = (...roles: PlatformRole[]) => SetMetadata(PLATFORM_ROLES, roles);

/** Minimum workspace role: VIEWER < MANAGER < OWNER. */
export const MIN_WORKSPACE_ROLE = 'minWorkspaceRole';
export const MinRole = (role: WorkspaceRole) => SetMetadata(MIN_WORKSPACE_ROLE, role);

/** Customer route that works even when the subscription has lapsed (billing, settings). */
export const SKIP_SUBSCRIPTION = 'skipSubscription';
export const AllowWithoutSubscription = () => SetMetadata(SKIP_SUBSCRIPTION, true);

/** Route is not scoped to an organization (profile, auth/me). */
export const NO_ORG = 'noOrg';
export const NoOrg = () => SetMetadata(NO_ORG, true);

export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user);

/** The organization of the current request (customer routes). */
export const OrgId = createParamDecorator((_d: unknown, ctx: ExecutionContext) => {
  const id = ctx.switchToHttp().getRequest<AuthedRequest>().user?.organizationId;
  if (!id) throw new Error('OrgId used on a route without OrgGuard');
  return id;
});
