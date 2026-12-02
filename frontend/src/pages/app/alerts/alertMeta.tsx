import type { ReactNode } from 'react';
import { PackageCheck, PackageX, Target, TrendingDown, TrendingUp, WifiOff } from 'lucide-react';
import type { AlertType } from '@/types';

export const alertMeta: Record<AlertType, { label: string; description: string; icon: ReactNode; bg: string; tone: 'red' | 'green' | 'amber' | 'teal' | 'purple' | 'gray' }> = {
  PRICE_INCREASE: { label: 'Price increase', description: 'A competitor raises a price.', icon: <TrendingUp className="h-4 w-4 text-rose-600" />, bg: 'bg-rose-50', tone: 'red' },
  PRICE_DECREASE: { label: 'Price decrease', description: 'A competitor lowers a price.', icon: <TrendingDown className="h-4 w-4 text-green-600" />, bg: 'bg-green-50', tone: 'green' },
  OUT_OF_STOCK: { label: 'Out of stock', description: 'A competitor product becomes unavailable.', icon: <PackageX className="h-4 w-4 text-amber-600" />, bg: 'bg-amber-50', tone: 'amber' },
  BACK_IN_STOCK: { label: 'Back in stock', description: 'A competitor product is available again.', icon: <PackageCheck className="h-4 w-4 text-teal-600" />, bg: 'bg-teal-50', tone: 'teal' },
  BELOW_TARGET: { label: 'Below target', description: 'A competitor price drops below your target price.', icon: <Target className="h-4 w-4 text-violet-600" />, bg: 'bg-violet-50', tone: 'purple' },
  MONITORING_FAILURE: { label: 'Monitoring failure', description: 'A monitoring check fails repeatedly.', icon: <WifiOff className="h-4 w-4 text-slate-600" />, bg: 'bg-slate-100', tone: 'gray' },
};
