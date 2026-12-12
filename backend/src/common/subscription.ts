import type { Subscription } from '@prisma/client';

/**
 * Can the workspace use the app? (same rule as the frontend's hasAccess)
 * ACTIVE always; PAST_DUE during the grace period; TRIALING until the trial ends;
 * CANCELED / INCOMPLETE until the paid period ends.
 */
export function hasAccess(s: Pick<Subscription, 'status' | 'trialEndsAt' | 'currentPeriodEnd' | 'updatedAt'>, graceDays = 7, now = Date.now()) {
  if (s.status === 'ACTIVE') return true;
  if (s.status === 'PAST_DUE') return s.currentPeriodEnd.getTime() + graceDays * 864e5 > now;
  if (s.status === 'TRIALING') return !s.trialEndsAt || s.trialEndsAt.getTime() > now;
  return s.currentPeriodEnd.getTime() > now;
}
