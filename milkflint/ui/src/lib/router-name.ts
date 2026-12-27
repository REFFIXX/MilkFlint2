import type { Board } from '@/lib/api/system';

/**
 * The router's hostname, or its model while the hostname is the firmware's own
 * name (the one it comes with), which would say the name of the product twice.
 */
export function routerName(board: Board | undefined): string {
  const product = board?.release?.distribution ?? 'MilkFlint';
  const named = board !== undefined && board.hostname.toLowerCase() !== product.toLowerCase() ? board.hostname : undefined;
  return named ?? board?.model ?? 'Router';
}
