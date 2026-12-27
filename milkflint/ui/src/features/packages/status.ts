import { z } from 'zod';
import { call } from '@/lib/ubus';

export const statusSchema = z.object({
  enabled: z.boolean(),
  /** `file`: installed from a file; `copy`: the router keeps that file, to install it again. */
  added: z.array(z.object({ name: z.string(), file: z.boolean(), copy: z.boolean().default(false) })),
  pending: z.array(z.string()),
  failed: z.array(z.object({ name: z.string(), reason: z.string() })),
});
export type RestoreStatus = z.output<typeof statusSchema>;

export function getRestoreStatus(): Promise<RestoreStatus> {
  return call('milkflint.packages', 'restore_status', {}, statusSchema);
}

/** The packages that an upgrade takes away for good. */
export function lostByUpgrade(status: RestoreStatus): string[] {
  return status.added.filter((p) => !status.enabled || (p.file && !p.copy)).map((p) => p.name);
}
