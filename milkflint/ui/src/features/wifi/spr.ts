import type { SpatialReuse } from '@/lib/api/wireless';

/** True only when the Wi-Fi driver reports a live spatial reuse mode control. */
export function isSprSupported(status: SpatialReuse | undefined): boolean {
  return status?.mode !== undefined && status.mode !== null;
}
