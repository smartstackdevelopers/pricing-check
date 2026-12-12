import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Public } from '../../common/decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { MailService } from '../mail/mail.service';
import { SettingsService } from '../settings/settings.service';

const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

class ContactDto {
  @IsString() @Length(2, 100) name: string;
  @Transform(lower) @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(120) company?: string;
  @IsOptional() @IsIn(['Sales', 'Support', 'Billing', 'Enterprise', 'Bug', 'Partnership']) topic?: 'Sales' | 'Support' | 'Billing' | 'Enterprise' | 'Bug' | 'Partnership';
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsString() @Length(10, 5000) message: string;
  /** Honeypot: real people leave it empty. */
  @IsOptional() @IsString() website?: string;
}

class NewsletterDto {
  @Transform(lower) @IsEmail() email: string;
}

@ApiTags('public')
@Controller()
@Public()
export class PublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
  ) {}

  @Get('health')
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', time: new Date() };
  }

  @Get('platform/status')
  status() {
    return this.settings.status();
  }

  @Get('plans')
  plans() {
    return this.billing.plans(true);
  }

  @Post('contact') @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 3600_000 } })
  async contact(@Body() dto: ContactDto) {
    if (dto.website) return { ok: true }; // bot
    const user = await this.prisma.user.findUnique({ where: { email: dto.email }, include: { memberships: { take: 1 } } });
    const topic = dto.topic ?? 'Support';
    const ticket = await this.prisma.supportTicket.create({
      data: {
        name: dto.name, email: dto.email, company: dto.company, topic, subject: dto.subject?.trim() || `${topic} enquiry from ${dto.name}`,
        priority: topic === 'Enterprise' || topic === 'Sales' ? 'HIGH' : 'MEDIUM', userId: user?.id, organizationId: user?.memberships[0]?.organizationId,
        messages: { create: { authorName: dto.name, authorId: user?.id, body: dto.message } },
      },
    });
    const s = await this.settings.get();
    await this.mail.send({ to: s.supportEmail, subject: `[TCK-${ticket.number}] ${ticket.subject}`, lines: [`From: ${dto.name} <${dto.email}>${dto.company ? ` — ${dto.company}` : ''}`, `Topic: ${topic}`, dto.message] });
    await this.mail.send({ to: dto.email, subject: `We received your message (TCK-${ticket.number})`, lines: [`Hi ${dto.name},`, 'Thanks for contacting Price Monitor. Our team will reply within one business day.'] });
    return { ok: true, ticket: `TCK-${ticket.number}` };
  }

  @Post('newsletter') @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 3600_000 } })
  async newsletter(@Body() dto: NewsletterDto) {
    await this.prisma.newsletterSubscriber.upsert({ where: { email: dto.email }, create: { email: dto.email }, update: {} });
    return { ok: true };
  }
}
