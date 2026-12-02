import { useDocumentTitle } from '@/lib/hooks';
import { APP_NAME } from '@/lib/utils';

function LegalPage({ title, sections }: { title: string; sections: [string, string][] }) {
  useDocumentTitle(title);
  return (
    <section className="container-page max-w-3xl py-16">
      <p className="text-sm font-semibold text-primary-600">Legal</p>
      <h1 className="mt-2 text-4xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">Last updated: December 1, 2026 · Template text — have it reviewed by a lawyer before launch.</p>
      <div className="mt-10 space-y-8">
        {sections.map(([h, p], i) => (
          <div key={h}>
            <h2 className="text-xl font-bold">{i + 1}. {h}</h2>
            <p className="mt-2 leading-relaxed text-slate-600">{p}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      sections={[
        ['Acceptance', `By creating an account on ${APP_NAME} you agree to these terms on behalf of yourself and your organization.`],
        ['The service', 'The platform collects publicly available pricing information from competitor product pages you provide and presents it in dashboards, alerts and reports.'],
        ['Your responsibilities', 'You are responsible for the URLs you submit and for using the data in line with applicable laws and the terms of the websites concerned.'],
        ['Subscriptions & billing', 'Paid plans renew automatically each billing period until cancelled. Upgrades are prorated; downgrades apply at the next period.'],
        ['Availability', 'We aim for high availability but cannot guarantee that every website can be monitored at all times.'],
        ['Termination', 'You can cancel at any time. We may suspend accounts that abuse the service or violate these terms.'],
      ]}
    />
  );
}

export function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      sections={[
        ['Data we collect', 'Account details (name, email, company), your product catalog, competitor URLs, and usage information needed to run the service.'],
        ['How we use data', 'To provide monitoring, alerts and reports, to bill your subscription and to improve the platform. We never sell your data.'],
        ['Data isolation', 'Each workspace’s data is logically isolated. Only members of your workspace and authorized support staff can access it.'],
        ['Processors', 'We use trusted providers for hosting, payments (Stripe) and email delivery (Resend).'],
        ['Retention', 'Price history is kept according to your plan. You can delete your workspace at any time; data is removed after a 7-day grace period.'],
        ['Your rights', 'You can access, export or delete your personal data by contacting support.'],
      ]}
    />
  );
}
