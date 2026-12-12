import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../config/env';

export interface MailInput {
  to: string | string[];
  subject: string;
  /** Short text paragraphs; rendered into the branded HTML layout. */
  lines: string[];
  action?: { label: string; url: string };
  attachments?: { filename: string; content: Buffer }[];
}

/**
 * Transactional email through Resend's HTTP API.
 * Without RESEND_API_KEY (development) the email is printed to the log instead of sent.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');

  async send(m: MailInput): Promise<{ id?: string }> {
    const to = Array.isArray(m.to) ? m.to : [m.to];
    if (!env().RESEND_API_KEY) {
      this.logger.log(`[dev email] to=${to.join(', ')} subject="${m.subject}"\n  ${m.lines.join('\n  ')}${m.action ? `\n  ${m.action.label}: ${m.action.url}` : ''}`);
      return {};
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env().RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env().EMAIL_FROM,
        to,
        subject: m.subject,
        html: layout(m),
        text: [...m.lines, m.action ? `${m.action.label}: ${m.action.url}` : ''].join('\n\n'),
        attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString('base64') })),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return (await res.json()) as { id: string };
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function layout(m: MailInput) {
  const body = m.lines.map((l) => `<p style="margin:0 0 14px;line-height:1.6;color:#334155">${esc(l)}</p>`).join('');
  const button = m.action
    ? `<p style="margin:24px 0"><a href="${esc(m.action.url)}" style="background:#4F46E5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${esc(m.action.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#F1F5F9;font-family:Inter,Segoe UI,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0B1437;padding:20px 28px;color:#fff;font-size:18px;font-weight:800">Price<span style="color:#C7D2FE">Monitor</span></td></tr>
<tr><td style="padding:28px">${body}${button}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #E2E8F0;font-size:12px;color:#94A3B8">Price Monitor — created by Smart Stack Developers</td></tr>
</table></td></tr></table></body></html>`;
}
