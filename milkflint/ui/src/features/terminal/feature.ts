import { SquareTerminalIcon } from 'lucide-react';
import { lazyPage } from '../lazy-page';
import type { Feature } from '../types';

export const feature = {
  id: 'terminal',
  title: 'Terminal',
  description: 'The command line of your router, in the browser.',
  icon: SquareTerminalIcon,
  group: 'advanced',
  order: 31,
  page: lazyPage(
    () => import('./page'),
    (m) => m.TerminalPage,
  ),
} satisfies Feature;
