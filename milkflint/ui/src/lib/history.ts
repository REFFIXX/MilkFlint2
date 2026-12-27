// The history of changes (features/history). The router compares its settings
// with the last time by itself; the page only says which page saved. It asks
// after a save, and when a person leaves a page, so a page that saves in a way
// of its own is in it too. It never stops a save: without an answer, the
// change is found the next time.
import { z } from 'zod';
import type { FeatureId } from '@/features/ids';
import { current } from '@/lib/router';
import { call } from '@/lib/ubus';

/** `page` is the one that is open now, unless it is given. Nothing that goes wrong in here reaches the caller. */
export async function noteChange(page?: FeatureId | ''): Promise<void> {
  try {
    await call('milkflint.history', 'note', { page: page ?? current() }, z.object({ ok: z.boolean().optional() }));
  } catch {
    // the router finds the change the next time
  }
}
