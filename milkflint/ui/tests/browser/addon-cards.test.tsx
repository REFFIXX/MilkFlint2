// MilkUI's own cards: a page installs the package it needs, and MilkUI updates itself.
import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { NeedsPackage } from '@/components/needs-package';
import { AddonCard } from '@/features/upgrade/addon-card';
import type * as Ubus from '@/lib/ubus';

const call = vi.hoisted(() => vi.fn<(object: string, method: string, args: Record<string, unknown>) => Promise<unknown>>());
vi.mock('@/lib/ubus', async (importOriginal) => ({ ...(await importOriginal<typeof Ubus>()), call }));
afterEach(async () => {
  await cleanup();
  call.mockReset();
});

test('a page installs what it needs, and says why it could not', async () => {
  const idle = { busy: false, page: '', ok: false, error: '' };
  let state = idle;
  call.mockImplementation((_object, method) => {
    if (method === 'need') state = { ...idle, busy: true, page: 'sqm' };
    const now = state;
    if (method === 'need_status' && state.busy) state = { ...state, busy: false, error: 'ERROR: no space left' };
    return Promise.resolve(now);
  });
  const done = vi.fn();
  const screen = await render(<NeedsPackage addon page="sqm" name="Smart Queue" what="It keeps games smooth." onDone={done} />);
  await screen.getByRole('button', { name: 'Install Smart Queue' }).click();
  await expect.element(screen.getByText(/Installing/)).toBeVisible();
  await expect.element(screen.getByText('ERROR: no space left'), { timeout: 6000 }).toBeVisible();
  expect(done).not.toHaveBeenCalled();
  call.mockResolvedValue({ busy: false, page: 'sqm', ok: true, error: '' });
  call.mockResolvedValueOnce({ busy: true, page: 'sqm', ok: false, error: '' });
  await screen.getByRole('button', { name: 'Install Smart Queue' }).click();
  await vi.waitFor(
    () => {
      expect(done).toHaveBeenCalledOnce();
    },
    { timeout: 6000 },
  );
});

test('on MilkFlint the page says it in its own words', async () => {
  const screen = await render(
    <NeedsPackage addon={false} page="sqm" name="Smart Queue" what="" onDone={() => undefined}>
      <p>Upgrade the firmware</p>
    </NeedsPackage>,
  );
  await expect.element(screen.getByText('Upgrade the firmware')).toBeVisible();
  expect(call).not.toHaveBeenCalled();
});

test('it updates itself, and opens again with the new version', async () => {
  const old = { installed: '0.1.0_beta3-r1', available: '0.2.0-r1', newer: true, busy: false, error: '' };
  call.mockResolvedValue({ ...old, available: null, newer: false });
  const reload = vi.fn();
  const screen = await render(<AddonCard reload={reload} />);
  await expect.element(screen.getByText('0.1.0 beta 3')).toBeVisible();
  call.mockResolvedValue(old);
  await screen.getByRole('button', { name: 'Look for an update' }).click();
  await expect.element(screen.getByText('MilkFlint2 0.2.0 is out')).toBeVisible();
  // the web server restarts in the middle of it
  call.mockResolvedValueOnce({ started: true }).mockRejectedValueOnce(new Error('unreachable'));
  call.mockResolvedValue({ ...old, installed: '0.2.0-r1', newer: false });
  await screen.getByRole('button', { name: 'Update', exact: true }).click();
  await vi.waitFor(
    () => {
      expect(reload).toHaveBeenCalledOnce();
    },
    { timeout: 12000 },
  );
}, 20000);
