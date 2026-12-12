import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomInt, randomUUID } from 'crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { env } from '../../config/env';
import { decrypt, encrypt, randomToken, sha256 } from '../../common/crypto';
import { AppError, Conflict, Unauthorized } from '../../common/errors';
import type { AccessPayload } from '../../common/guards';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SettingsService } from '../settings/settings.service';
import type { RegisterDto } from './auth.dto';

const ACCESS_TTL = '15m';
const REFRESH_TTL_DAYS = 7;
const MFA_TTL = '10m';
const STAFF = ['SUPPORT_ADMIN', 'SUPER_ADMIN'];

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: Awaited<ReturnType<AuthService['me']>>;
}

authenticator.options = { window: 1 };

const RECOVERY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const recoveryPart = () => Array.from({ length: 4 }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]).join('');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    private readonly settings: SettingsService,
  ) {}

  /* ---------------------------------------------------------------- register / login */

  async register(dto: RegisterDto, client: ClientInfo): Promise<Session> {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) throw Conflict('EMAIL_TAKEN', 'An account with this email already exists.');
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const settings = await this.settings.get();
    const plan =
      (dto.plan && (await this.prisma.plan.findFirst({ where: { slug: dto.plan, isActive: true, priceMonthly: { not: null } } }))) ||
      (await this.prisma.plan.findFirst({ where: { isActive: true, isPublic: true, priceMonthly: { not: null } }, orderBy: { sortOrder: 'asc' } }));
    if (!plan) throw new AppError('NO_PLANS', 'No plans are configured yet. Please contact support.', 503);

    const user = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { email: dto.email, fullName: dto.name.trim(), passwordHash, status: 'PENDING' } });
      const org = await tx.organization.create({
        data: { name: dto.company.trim(), slug: await this.uniqueSlug(dto.company), ownerId: u.id, members: { create: { userId: u.id, role: 'OWNER', joinedAt: new Date() } } },
      });
      const trialDays = plan.trialDays || settings.trialDays;
      const trialEndsAt = new Date(Date.now() + trialDays * 864e5);
      await tx.subscription.create({
        data: { organizationId: org.id, planId: plan.id, status: 'TRIALING', billingCycle: dto.cycle ?? 'MONTHLY', trialEndsAt, currentPeriodEnd: trialEndsAt },
      });
      return u;
    });

    await this.sendVerification(user);
    return this.createSession(user, client);
  }

  async login(email: string, password: string, client: ClientInfo): Promise<Session | { status: 'mfa'; mfaToken: string; enrolled: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Same error for unknown email and wrong password; still hash to keep timing similar.
    const valid = user && !user.deletedAt ? await argon2.verify(user.passwordHash, password) : (await argon2.hash(password), false);
    if (!user || !valid) throw Unauthorized('INVALID_CREDENTIALS', 'Invalid email or password.');
    if (user.status === 'SUSPENDED') throw new AppError('ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact support.', 403);

    if (STAFF.includes(user.platformRole)) {
      const mfaToken = await this.jwt.signAsync({ sub: user.id, purpose: 'mfa' }, { secret: env().JWT_ACCESS_SECRET, expiresIn: MFA_TTL });
      return { status: 'mfa', mfaToken, enrolled: !!user.mfaEnabledAt };
    }
    return this.createSession(user, client);
  }

  /* ---------------------------------------------------------------- two-factor (staff) */

  private async mfaUser(mfaToken: string) {
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; purpose: string }>(mfaToken, { secret: env().JWT_ACCESS_SECRET });
      if (p.purpose !== 'mfa') throw new Error('wrong purpose');
      return await this.prisma.user.findUniqueOrThrow({ where: { id: p.sub } });
    } catch {
      throw Unauthorized('MFA_EXPIRED', 'Your sign-in step expired. Please log in again.');
    }
  }

  /** First-time setup: returns the secret and a QR code for the authenticator app. */
  async mfaSetup(mfaToken: string) {
    const user = await this.mfaUser(mfaToken);
    if (user.mfaEnabledAt) throw Conflict('MFA_ALREADY_ENABLED', 'Two-factor authentication is already set up.');
    const secret = authenticator.generateSecret(20);
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaSecret: encrypt(secret) } });
    const otpauthUrl = authenticator.keyuri(user.email, 'Price Monitor', secret);
    return { secret, otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 240 }) };
  }

  async mfaVerify(mfaToken: string, code: string, kind: 'totp' | 'recovery', client: ClientInfo) {
    const user = await this.mfaUser(mfaToken);
    if (!user.mfaSecret) throw new AppError('MFA_NOT_SETUP', 'Set up your authenticator app first.');
    const secret = decrypt(user.mfaSecret);

    let recoveryCodes: string[] | undefined;
    if (kind === 'recovery') {
      if (!user.mfaEnabledAt) throw new AppError('INVALID_CODE', 'That recovery code is not valid.');
      const normalized = code.trim().toLowerCase();
      let matchIndex = -1;
      for (let i = 0; i < user.mfaRecoveryHashes.length; i++) {
        if (await argon2.verify(user.mfaRecoveryHashes[i]!, normalized)) { matchIndex = i; break; }
      }
      if (matchIndex < 0) throw new AppError('INVALID_CODE', 'That recovery code is not valid.');
      await this.prisma.user.update({ where: { id: user.id }, data: { mfaRecoveryHashes: user.mfaRecoveryHashes.filter((_, i) => i !== matchIndex) } });
    } else {
      if (!authenticator.check(code, secret)) throw new AppError('INVALID_CODE', 'That code is not valid. Check your authenticator app and try again.');
      if (!user.mfaEnabledAt) {
        recoveryCodes = Array.from({ length: 8 }, () => `${recoveryPart()}-${recoveryPart()}`);
        const hashes = await Promise.all(recoveryCodes.map((c) => argon2.hash(c)));
        await this.prisma.user.update({ where: { id: user.id }, data: { mfaEnabledAt: new Date(), mfaRecoveryHashes: hashes } });
      }
    }
    const session = await this.createSession(user, client);
    return { ...session, recoveryCodes };
  }

  /* ---------------------------------------------------------------- sessions */

  async createSession(user: User, client: ClientInfo, familyId: string = randomUUID()): Promise<Session> {
    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 864e5);
    const row = await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: sha256(refreshToken), familyId, expiresAt: refreshExpiresAt, userAgent: client.userAgent?.slice(0, 300), ipAddress: client.ip },
    });
    const payload: AccessPayload = { sub: user.id, role: user.platformRole, sid: row.familyId, email: user.email, name: user.fullName };
    const accessToken = await this.jwt.signAsync(payload, { secret: env().JWT_ACCESS_SECRET, expiresIn: ACCESS_TTL });
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { accessToken, refreshToken, refreshExpiresAt, user: await this.me(user.id) };
  }

  /** Rotates the refresh token. Re-use of an already rotated token revokes the whole family (theft detection). */
  async refresh(token: string | undefined, client: ClientInfo): Promise<Session> {
    if (!token) throw Unauthorized('NO_SESSION', 'Please log in.');
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!row) throw Unauthorized('NO_SESSION', 'Please log in.');
    if (row.revokedAt) {
      await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
      throw Unauthorized('SESSION_REVOKED', 'For your security you were signed out. Please log in again.');
    }
    if (row.expiresAt < new Date() || row.user.status === 'SUSPENDED' || row.user.deletedAt) throw Unauthorized('SESSION_EXPIRED', 'Your session has expired. Please log in again.');
    await this.prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date(), lastUsedAt: new Date() } });
    return this.createSession(row.user, client, row.familyId);
  }

  async logout(token: string | undefined) {
    if (!token) return;
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (row) await this.prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** GET /auth/me — shape matches the frontend SessionUser, plus memberships and plan. */
  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { memberships: { where: { joinedAt: { not: null } }, include: { organization: true }, orderBy: { createdAt: 'asc' } } },
    });
    const active = user.memberships[0];
    const sub = active
      ? await this.prisma.subscription.findFirst({ where: { organizationId: active.organizationId }, orderBy: { createdAt: 'desc' }, include: { plan: true } })
      : null;
    return {
      id: user.id,
      name: user.fullName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.platformRole,
      workspaceRole: active?.role ?? 'VIEWER',
      organization: active?.organization.name ?? '—',
      organizationId: active?.organizationId ?? null,
      emailVerified: !!user.emailVerifiedAt,
      onboarded: (active?.organization.onboardingStep ?? 3) >= 3,
      mfaEnabled: !!user.mfaEnabledAt,
      preferences: user.preferences,
      memberships: user.memberships.map((m) => ({ organizationId: m.organizationId, name: m.organization.name, role: m.role })),
      subscription: sub ? { status: sub.status, plan: sub.plan.name, planId: sub.planId, trialEndsAt: sub.trialEndsAt, currentPeriodEnd: sub.currentPeriodEnd } : null,
    };
  }

  /* ---------------------------------------------------------------- email verification & password reset */

  private async issueToken(userId: string, purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD', hours: number) {
    const token = randomToken(32);
    await this.prisma.userToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
    await this.prisma.userToken.create({ data: { userId, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + hours * 3600e3) } });
    return token;
  }

  private async consumeToken(token: string, purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD') {
    const row = await this.prisma.userToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.purpose !== purpose || row.usedAt) throw new AppError('TOKEN_INVALID', 'This link is not valid or was already used.');
    if (row.expiresAt < new Date()) throw new AppError('TOKEN_EXPIRED', 'This link has expired. Request a new one.');
    await this.prisma.userToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    return row.userId;
  }

  async sendVerification(user: Pick<User, 'id' | 'email' | 'fullName' | 'emailVerifiedAt'>) {
    if (user.emailVerifiedAt) return;
    const token = await this.issueToken(user.id, 'VERIFY_EMAIL', 48);
    await this.mail.send({
      to: user.email,
      subject: 'Verify your email for Price Monitor',
      lines: [`Hi ${user.fullName},`, 'Please confirm your email address to finish setting up your workspace. The link is valid for 48 hours.'],
      action: { label: 'Verify email', url: `${env().APP_URL}/verify-email?token=${token}` },
    });
  }

  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) await this.sendVerification(user);
  }

  async verifyEmail(token: string) {
    const userId = await this.consumeToken(token, 'VERIFY_EMAIL');
    await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date(), status: 'ACTIVE' } });
  }

  /** Always succeeds (no account enumeration). */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt) return;
    const token = await this.issueToken(user.id, 'RESET_PASSWORD', 1);
    await this.mail.send({
      to: user.email,
      subject: 'Reset your Price Monitor password',
      lines: [`Hi ${user.fullName},`, 'Someone asked to reset your password. The link is valid for 1 hour. If this was not you, ignore this email.'],
      action: { label: 'Reset password', url: `${env().APP_URL}/reset-password?token=${token}` },
    });
  }

  async resetPassword(token: string, password: string) {
    const userId = await this.consumeToken(token, 'RESET_PASSWORD');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await argon2.hash(password, { type: argon2.argon2id }) } });
    // Sign out everywhere after a reset.
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /* ---------------------------------------------------------------- invitations */

  /** Accept a workspace invitation. New people set a name and password; existing users just join. */
  async acceptInvite(token: string, name: string | undefined, password: string | undefined, client: ClientInfo) {
    const member = await this.prisma.organizationMember.findUnique({ where: { inviteTokenHash: sha256(token) } });
    if (!member || member.joinedAt) throw new AppError('TOKEN_INVALID', 'This invitation is not valid or was already used.');
    if (member.inviteExpiresAt && member.inviteExpiresAt < new Date()) throw new AppError('TOKEN_EXPIRED', 'This invitation has expired. Ask the workspace owner to invite you again.');
    let user = await this.prisma.user.findUnique({ where: { email: member.invitedEmail! } });
    if (!user) {
      if (!name || !password) throw new AppError('DETAILS_REQUIRED', 'Enter your name and a password to create your account.');
      user = await this.prisma.user.create({
        data: { email: member.invitedEmail!, fullName: name, passwordHash: await argon2.hash(password, { type: argon2.argon2id }), status: 'ACTIVE', emailVerifiedAt: new Date() },
      });
    }
    await this.prisma.organizationMember.update({ where: { id: member.id }, data: { userId: user.id, joinedAt: new Date(), inviteTokenHash: null } });
    return this.createSession(user, client);
  }

  private async uniqueSlug(name: string) {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'workspace';
    for (let i = 0; i < 20; i++) {
      const slug = i ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
      if (!(await this.prisma.organization.findUnique({ where: { slug } }))) return slug;
    }
    return `${base}-${randomUUID().slice(0, 8)}`;
  }
}
