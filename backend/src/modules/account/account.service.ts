import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomToken, sha256 } from '../../common/crypto';
import { AppError, Conflict, Forbidden, NotFound } from '../../common/errors';
import { env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly settings: SettingsService,
  ) {}

  /* ---------------- profile */

  updateProfile(userId: string, input: { name?: string; avatarUrl?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { fullName: input.name, avatarUrl: input.avatarUrl },
      select: { id: true, fullName: true, email: true, avatarUrl: true },
    });
  }

  async changePassword(userId: string, current: string, next: string, keepSessionFamily?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await argon2.verify(user.passwordHash, current))) throw new AppError('INVALID_PASSWORD', 'Current password is incorrect.');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await argon2.hash(next, { type: argon2.argon2id }) } });
    // Sign out other devices.
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null, NOT: keepSessionFamily ? { familyId: keepSessionFamily } : undefined }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  async setPreferences(userId: string, preferences: Record<string, unknown>) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const merged = { ...(user.preferences as object), ...preferences };
    await this.prisma.user.update({ where: { id: userId }, data: { preferences: merged as Prisma.InputJsonObject } });
    return merged;
  }

  /** One entry per active login (refresh-token family). */
  async sessions(userId: string, currentFamily?: string) {
    const rows = await this.prisma.refreshToken.findMany({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastUsedAt: 'desc' } });
    const seen = new Set<string>();
    return rows
      .filter((r) => (seen.has(r.familyId) ? false : (seen.add(r.familyId), true)))
      .map((r) => ({ id: r.familyId, device: describeAgent(r.userAgent), location: '—', ip: r.ipAddress ?? '—', lastActive: r.lastUsedAt, current: r.familyId === currentFamily }));
  }

  async revokeSession(userId: string, familyId: string) {
    await this.prisma.refreshToken.updateMany({ where: { userId, familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  async revokeOtherSessions(userId: string, currentFamily?: string) {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null, NOT: currentFamily ? { familyId: currentFamily } : undefined }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  /* ---------------- organization */

  organization(organizationId: string) {
    return this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
  }

  updateOrganization(organizationId: string, input: Record<string, unknown>) {
    return this.prisma.organization.update({ where: { id: organizationId }, data: input });
  }

  async members(organizationId: string) {
    const rows = await this.prisma.organizationMember.findMany({ where: { organizationId }, include: { user: true }, orderBy: { createdAt: 'asc' } });
    return rows.map((m) => ({
      id: m.id,
      name: m.user?.fullName ?? '',
      email: m.user?.email ?? m.invitedEmail ?? '',
      role: m.role,
      status: m.joinedAt ? 'ACTIVE' : 'INVITED',
      joinedAt: m.joinedAt ?? m.createdAt,
    }));
  }

  private async assertTeamEnabled() {
    if (!(await this.settings.get()).flags.team) throw Forbidden('Team features are currently disabled.');
  }

  async invite(organizationId: string, invitedById: string, email: string, role: 'OWNER' | 'MANAGER' | 'VIEWER') {
    await this.assertTeamEnabled();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    const dup = await this.prisma.organizationMember.findFirst({ where: { organizationId, OR: [{ invitedEmail: email }, ...(existingUser ? [{ userId: existingUser.id }] : [])] } });
    if (dup) throw Conflict('DUPLICATE', 'This person is already a member or invited.');
    const token = randomToken(32);
    const [org, inviter] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: invitedById } }),
    ]);
    const m = await this.prisma.organizationMember.create({
      data: { organizationId, role, invitedById, invitedEmail: email, inviteTokenHash: sha256(token), inviteExpiresAt: new Date(Date.now() + 7 * 864e5) },
    });
    await this.mail.send({
      to: email,
      subject: `${inviter.fullName} invited you to ${org.name} on Price Monitor`,
      lines: [`${inviter.fullName} invited you to join the ${org.name} workspace as ${role.toLowerCase()}.`, 'The invitation is valid for 7 days.'],
      action: { label: 'Accept invitation', url: `${env().APP_URL}/accept-invite?token=${token}` },
    });
    return { id: m.id, email, role, status: 'INVITED' };
  }

  async updateMember(organizationId: string, actorId: string, memberId: string, role: 'OWNER' | 'MANAGER' | 'VIEWER') {
    const m = await this.prisma.organizationMember.findFirst({ where: { id: memberId, organizationId } });
    if (!m) throw NotFound('Member');
    if (m.userId === actorId && role !== 'OWNER') await this.assertAnotherOwner(organizationId, m.id);
    await this.prisma.organizationMember.update({ where: { id: m.id }, data: { role } });
    return { ok: true };
  }

  async removeMember(organizationId: string, memberId: string) {
    const m = await this.prisma.organizationMember.findFirst({ where: { id: memberId, organizationId } });
    if (!m) throw NotFound('Member');
    if (m.role === 'OWNER') await this.assertAnotherOwner(organizationId, m.id);
    await this.prisma.organizationMember.delete({ where: { id: m.id } });
    return { ok: true };
  }

  private async assertAnotherOwner(organizationId: string, exceptMemberId: string) {
    const others = await this.prisma.organizationMember.count({ where: { organizationId, role: 'OWNER', joinedAt: { not: null }, NOT: { id: exceptMemberId } } });
    if (!others) throw new AppError('LAST_OWNER', 'A workspace needs at least one owner.');
  }

  /* ---------------- API keys */

  async apiKeys(organizationId: string) {
    return this.prisma.apiKey.findMany({
      where: { organizationId, revokedAt: null },
      select: { id: true, name: true, prefix: true, scope: true, createdAt: true, lastUsedAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** The secret is returned exactly once; only its hash is stored. */
  async createApiKey(organizationId: string, userId: string, name: string, scope: 'READ' | 'READ_WRITE') {
    if (!(await this.settings.get()).flags.apiAccess) throw Forbidden('API access is currently disabled.');
    if ((await this.prisma.apiKey.count({ where: { organizationId, revokedAt: null } })) >= 5) throw new AppError('KEY_LIMIT', 'You can have up to 5 active API keys. Revoke one first.');
    const secret = `pw_live_${randomToken(24)}`;
    const key = await this.prisma.apiKey.create({
      data: { organizationId, createdById: userId, name, scope, prefix: secret.slice(0, 12), keyHash: sha256(secret) },
      select: { id: true, name: true, prefix: true, scope: true, createdAt: true, lastUsedAt: true },
    });
    return { key, secret };
  }

  async revokeApiKey(organizationId: string, id: string) {
    const r = await this.prisma.apiKey.updateMany({ where: { id, organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!r.count) throw NotFound('API key');
    return { ok: true };
  }
}

function describeAgent(ua?: string | null) {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}
