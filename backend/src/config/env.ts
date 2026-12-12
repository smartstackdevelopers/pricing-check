import { z } from 'zod';

/** Validated environment. The process refuses to start with a missing or weak value. */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  APP_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().min(32),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('Price Monitor <no-reply@smartstackdevelopers.com>'),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  STORAGE_DIR: z.string().default('./storage'),
  SCRAPER_USER_AGENT: z.string().default('PriceMonitorBot/1.0 (+https://smartstackdevelopers.com/bot)'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(100).default(10),
  RUN_WORKERS_IN_API: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  // Load ./.env when present (Node >= 20.12); real environment variables win.
  try {
    process.loadEnvFile();
  } catch {
    /* no .env file */
  }
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProd = () => env().NODE_ENV === 'production';
