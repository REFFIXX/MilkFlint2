// Every page, on a router that does not answer the way it should: a page may
// say that something went wrong, but it must never fall over, and never ask
// the router without a pause. `odd` makes its
// answers from the page's own schema (tests/browser/odd-answers.ts), so they
// are all answers the page says it can read. VITE_RUNS=50 VITE_SEED=7 looks further.
import { Component, type ReactElement, type ReactNode, Suspense } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { featureById } from '@/features';
import { featureIds } from '@/features/ids';
import type * as Ubus from '@/lib/ubus';
import 'virtual:milkflint-themes.css';
import '@/styles.css';

const router = vi.hoisted(() => ({ mode: 'missing', seed: 1, calls: 0 }));

vi.mock('@/lib/ubus', async (importOriginal) => {
  const real = await importOriginal<typeof Ubus>();
  const reply = async (
    object: string,
    method: string,
    params: Record<string, unknown>,
    schema?: Parameters<typeof real.call>[3],
  ) => {
    router.calls++;
    if (router.mode === 'silent') return new Promise<never>(() => undefined);
    if (router.mode === 'missing') throw new real.UbusError(object, method, real.UbusStatus.methodNotFound);
    if (router.mode === 'denied') throw new real.UbusError(object, method, real.UbusStatus.permissionDenied, -32002);
    if (router.mode === 'gone') throw new real.UnreachableError(new Error('gone'));
    if (schema === undefined) return undefined;
    if (router.mode === 'empty') return schema.parse({});
    const { odd } = await import('./odd-answers');
    if (router.mode === 'busy') {
      const { answer } = await import('./router');
      const raw = answer('busy', object, method, params);
      if (raw !== undefined) return schema.parse(raw);
    }
    return schema.parse(odd(schema, `${String(router.seed)} ${object} ${method} ${JSON.stringify(params)}`));
  };
  return {
    ...real,
    call: reply,
    callAnonymous: reply,
    exec: (object: string, method: string, params: Record<string, unknown> = {}) => reply(object, method, params),
  };
});

class Catch extends Component<{ children: ReactNode; onCrash: (e: unknown) => void }, { crashed: boolean }> {
  override state = { crashed: false };
  static getDerivedStateFromError(): { crashed: boolean } {
    return { crashed: true };
  }
  override componentDidCatch(e: unknown): void {
    this.props.onCrash(e);
  }
  override render(): ReactNode {
    return this.state.crashed ? null : this.props.children;
  }
}

const env = import.meta.env as Record<string, string | undefined>;
const runs = Number(env['VITE_RUNS'] ?? '2');
const first = Number(env['VITE_SEED'] ?? '1');

async function open(id: (typeof featureIds)[number]): Promise<string | undefined> {
  let crash: string | undefined;
  const Page = featureById(id).page;
  const page = (
    <TooltipProvider>
      <Catch
        onCrash={(e) => {
          crash = e instanceof Error ? `${e.message}\n${(e.stack ?? '').split('\n').slice(1, 5).join('\n')}` : String(e);
        }}
      >
        <Suspense fallback={<i data-testid="loading" />}>
          <Page />
        </Suspense>
      </Catch>
    </TooltipProvider>
  ) satisfies ReactElement;
  const screen = await render(page);
  await expect.poll(() => crash !== undefined || screen.container.querySelector('[data-testid="loading"]') === null).toBe(true);
  // the first answers, and what the page asks after them
  const before = router.calls;
  for (let quiet = 0, seen = router.calls; quiet < 3; seen = router.calls) {
    await new Promise((r) => setTimeout(r, 12));
    quiet = seen === router.calls ? quiet + 1 : 0;
    if (router.calls - before > 300) crash ??= 'it asks the router again and again, without a pause';
    if (crash !== undefined) break;
  }
  await cleanup();
  return crash;
}

afterEach(() => {
  localStorage.clear();
});

for (const id of featureIds) {
  test(`${id}: stands with a router that answers badly, and with odd answers`, async () => {
    const crashes: string[] = [];
    const attempt = async (name: string): Promise<void> => {
      const crash = await open(id);
      if (crash !== undefined) crashes.push(`${name}: ${crash}`);
    };
    for (const mode of ['missing', 'denied', 'gone', 'empty', 'silent']) {
      router.mode = mode;
      await attempt(mode);
    }
    for (let seed = first; seed < first + runs; seed++) {
      router.seed = seed;
      for (const mode of ['odd', 'busy']) {
        router.mode = mode;
        await attempt(`${mode}, seed ${String(seed)}`);
      }
    }
    // a link that was cut, or made by hand
    router.mode = 'busy';
    for (const sub of ['%', '%E0%A4%A', 'nothing/here', '__proto__', '<b>']) {
      window.location.hash = `#/${id}/${sub}`;
      await attempt(`address ${sub}`);
    }
    window.location.hash = '';
    expect(crashes.join('\n\n')).toBe('');
  }, 60_000);
}
