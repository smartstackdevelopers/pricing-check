import { BarChart3, Bell, FileSpreadsheet, GitCompareArrows, History, Link2, Package, RefreshCw, ShieldCheck } from 'lucide-react';

export const features = [
  { icon: <Package />, title: 'Product catalog', text: 'Add your products with SKU, price, category and target price — one by one or by CSV import.', bullets: ['SKU and category management', 'Target price per product', 'Bulk CSV / Excel import'] },
  { icon: <Link2 />, title: 'Competitor tracking', text: 'Link competitor stores and product pages. Track multiple competitors for every product.', bullets: ['Unlimited stores per product', 'URL validation with live preview', 'Monitoring status per URL'] },
  { icon: <RefreshCw />, title: 'Automatic price collection', text: 'Our background workers check competitor pages on schedule — every 24h down to hourly.', bullets: ['Structured data & site rules', 'Automatic retries', 'Stock availability tracking'] },
  { icon: <GitCompareArrows />, title: 'Price comparison', text: 'See the cheapest competitor, the highest price and exactly where you stand in the market.', bullets: ['Market position per product', 'Comparison matrix', 'Gap vs lowest price'] },
  { icon: <History />, title: 'Price history', text: 'Every price change is stored so you can analyze trends and competitor pricing patterns.', bullets: ['Daily / weekly / monthly views', 'Min & max analysis', 'Custom date ranges'] },
  { icon: <Bell />, title: 'Instant alerts', text: 'Get notified in the dashboard and by email the moment a competitor changes a price.', bullets: ['Increase & decrease alerts', 'Out-of-stock alerts', 'Below-target alerts'] },
  { icon: <FileSpreadsheet />, title: 'Reports & exports', text: 'Download comparison, competitor and history reports or receive them weekly by email.', bullets: ['CSV and Excel exports', 'Scheduled email reports', 'Increase / decrease summaries'] },
  { icon: <BarChart3 />, title: 'Analytics', text: 'Understand your market position, the most volatile products and the most active competitors.', bullets: ['Position distribution', 'Competitor activity', 'Category price gaps'] },
  { icon: <ShieldCheck />, title: 'Secure by design', text: 'Your data is isolated per workspace, encrypted in transit and backed up daily.', bullets: ['Role-based access', 'Workspace data isolation', 'Daily backups'] },
];

export const steps = [
  { title: 'Add your products', text: 'Create your catalog manually or import a CSV in seconds.' },
  { title: 'Add competitor URLs', text: 'Paste the product page of each competitor. We validate it instantly.' },
  { title: 'We check prices on schedule', text: 'Background workers collect price and stock — no manual work.' },
  { title: 'Get alerts & reports', text: 'React to price changes with alerts, charts and exports.' },
];

export const faqs: { cat: 'General' | 'Monitoring' | 'Billing' | 'Security'; q: string; a: string }[] = [
  { cat: 'General', q: 'Who is this platform for?', a: 'E-commerce businesses, online retailers, Shopify and WooCommerce store owners, marketplace sellers, wholesale businesses and pricing teams who need to track competitor prices.' },
  { cat: 'General', q: 'Do I need technical skills to use it?', a: 'No. You add your products and paste competitor product URLs. Everything else — price collection, history and alerts — runs automatically.' },
  { cat: 'General', q: 'Can I invite my team?', a: 'Yes. Owners can invite managers and viewers to their workspace. Managers can edit products; viewers have read-only access.' },
  { cat: 'Monitoring', q: 'How often are prices checked?', a: 'It depends on your plan: every 24 hours on Starter, every 12 hours on Growth, every 6 hours on Business and down to hourly on Enterprise. You can also trigger a manual “Check now”.' },
  { cat: 'Monitoring', q: 'Which websites are supported?', a: 'We support most stores that publish structured product data, plus a growing list of sites with dedicated extraction rules. When you add a URL we tell you immediately whether it is supported.' },
  { cat: 'Monitoring', q: 'What happens if a check fails?', a: 'We retry automatically. If a URL keeps failing, you receive a monitoring-failure alert and our team reviews the site rules.' },
  { cat: 'Monitoring', q: 'Do you track stock availability?', a: 'Yes. We record in-stock / out-of-stock status and can alert you when a competitor runs out of stock.' },
  { cat: 'Billing', q: 'Is there a free trial?', a: 'Every plan starts with a 14-day free trial. No credit card is required to start.' },
  { cat: 'Billing', q: 'Can I change plans later?', a: 'Yes. Upgrades apply immediately with prorated billing. Downgrades take effect at the end of the billing period.' },
  { cat: 'Billing', q: 'Do you offer yearly billing?', a: 'Yes — yearly billing gives you two months free compared with monthly billing.' },
  { cat: 'Security', q: 'Is my data private?', a: 'Each workspace’s data is isolated. Only members of your workspace can see your products, competitors and prices.' },
  { cat: 'Security', q: 'Do you respect website rules?', a: 'Yes. We only read public product pages, respect robots.txt and apply per-domain request limits.' },
];

export const testimonials = [
  { name: 'Sara Malik', role: 'Founder, Urban Threads', text: 'We used to spend 6 hours a week in spreadsheets. Now we get an alert the moment a competitor drops a price.' },
  { name: 'James Wilson', role: 'E-commerce Manager, Bright Electronics', text: 'The comparison matrix shows exactly where we are too expensive. Our conversion rate went up within a month.' },
  { name: 'Ahmed Raza', role: 'Pricing Lead, Daily Deals PK', text: 'Weekly reports land in our inbox every Monday. The whole team finally looks at the same numbers.' },
];
