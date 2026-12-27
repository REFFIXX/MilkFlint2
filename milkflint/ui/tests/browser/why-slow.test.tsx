import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import type * as Use from '@/features/dashboard/use-dashboard';
import type * as Quality from '@/features/network-quality/api';
import { WhySlowPage } from '@/features/why-slow/page';
import type * as Uci from '@/lib/api/uci';
import { dashboard, NOW } from './fixtures';

const router = vi.hoisted(() => ({ ping: 12, weak: false, limit: false }));
const mac = 'aa:00:00:00:00:77';

vi.mock('@/features/dashboard/use-dashboard', async (importOriginal) => {
  const real = await importOriginal<typeof Use>();
  let kept: Use.Dashboard | undefined;
  return {
    ...real,
    useDashboard: () => {
      if (kept === undefined) {
        const d = dashboard('busy');
        const first = d.clients[0];
        if (first === undefined) throw new Error('no device in the fixtures');
        kept = {
          ...d,
          clients: [
            { ...first, mac, name: 'Garden camera with a rather long name', signal: -84, snr: 8, txRate: 6e6 },
            ...d.clients.slice(1),
          ],
        };
      }
      return { data: kept, error: undefined, loading: false, refreshing: false, refresh: () => undefined };
    },
  };
});
vi.mock('@/features/network-quality/api', async (importOriginal) => ({
  ...(await importOriginal<typeof Quality>()),
  getStatus: () =>
    Promise.resolve({
      enabled: true,
      now: NOW,
      interval: 10,
      targets: null,
      gateway_answers: true,
      samples: Array.from({ length: 360 }, (_, i) => ({
        t: NOW - 3595 + i * 10,
        gateway: 1,
        internet: i >= 330 ? router.ping : 12,
        dns: 14,
      })),
    }),
}));
vi.mock('@/lib/api/uci', async (importOriginal) => ({
  ...(await importOriginal<typeof Uci>()),
  getConfig: () =>
    Promise.resolve(
      router.limit ? [{ '.type': 'device_limit', '.name': 'limit_aa0000000077', '.index': 0, mac, down: '5000' }] : [],
    ),
}));

afterEach(async () => {
  await cleanup();
  router.ping = 12;
  router.limit = false;
});
const draw = (): ReturnType<typeof render> =>
  render(
    <TooltipProvider>
      <div className="p-4">
        <WhySlowPage />
      </div>
    </TooltipProvider>,
  );
const answer = (): ReturnType<typeof page.getByRole> => page.getByRole('status', { name: 'The answer' });
const pick = async (): Promise<void> => {
  await page.getByRole('combobox', { name: 'What is slow?' }).click();
  await page.getByRole('option', { name: /Garden camera/ }).click();
};

for (const [width, name] of [
  [375, 'phone'],
  [1200, 'computer'],
] as const)
  test(`a device far away, on a ${name}`, async () => {
    await page.viewport(width, 900);
    await draw();
    await pick();
    await expect.element(answer().getByText(/hardly hears the router/)).toBeVisible();
    await expect.element(answer().getByRole('link', { name: 'Wi-Fi Health' })).toHaveAttribute('href', '#/wifi-health');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

test('a full line', async () => {
  router.ping = 140;
  await draw();
  await expect.element(answer().getByText(/is full|fills the/)).toBeVisible();
});

test('a limit that a person set comes before the bad Wi-Fi', async () => {
  router.limit = true;
  await draw();
  await pick();
  await expect.element(answer().getByText(/speed limit: 5 Mbit/)).toBeVisible();
});
