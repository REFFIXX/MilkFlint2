import { z } from 'zod';
import { call } from '@/lib/ubus';

const appSchema = z.object({ id: z.string(), title: z.string(), path: z.string(), file: z.string().optional() });
export type LuciApp = z.output<typeof appSchema>;

/** The LuCI apps of other people on this router; none when it doesn't say. */
export function luciApps(): Promise<LuciApp[]> {
  return call('milkflint.luci', 'apps', {}, z.object({ apps: z.array(appSchema) })).then(
    (r) => r.apps,
    () => [],
  );
}
