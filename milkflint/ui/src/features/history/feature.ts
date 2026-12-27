import { HistoryIcon } from 'lucide-react';
import { lazyPage } from '../lazy-page';
import type { Feature } from '../types';

export const feature = {
  id: 'history',
  title: 'History',
  description: 'Every change of your settings, and the way back.',
  icon: HistoryIcon,
  group: 'system',
  order: 29,
  page: lazyPage(
    () => import('./page'),
    (m) => m.HistoryPage,
  ),
} satisfies Feature;
