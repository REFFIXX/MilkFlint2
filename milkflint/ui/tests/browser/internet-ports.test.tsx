import 'virtual:milkflint-themes.css';
import '@/styles.css';
import type { ReactElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { InternetPorts, type PortUse } from '@/features/internet/ports-card';
import type { NetworkDevice, NetworkInterface } from '@/lib/api/network';

vi.mock('@/lib/api/network', async (original) => ({
  ...(await original<object>()),
  getBuiltinPorts: () =>
    Promise.resolve([
      { role: 'wan', device: 'wan' },
      { role: 'lan', device: 'lan1' },
      { role: 'lan', device: 'lan2' },
    ]),
}));
afterEach(() => cleanup());

const link = (up: boolean): NetworkDevice => ({ carrier: up, speed: up ? '1000F' : undefined });
const DEVICES = {
  wan: link(true),
  lan1: link(true),
  lan2: link(false),
  'br-lan': { 'bridge-members': ['lan2'] } as NetworkDevice,
};
const WAN = { interface: 'wan', up: true, device: 'wan' } as NetworkInterface;

function Card({
  backup,
  onUse,
}: {
  backup?: Partial<NetworkInterface>;
  onUse: (device: string, use: PortUse) => void;
}): ReactElement {
  return (
    <TooltipProvider>
      <InternetPorts
        devices={DEVICES}
        interfaces={[
          WAN,
          ...(backup === undefined ? [] : [{ interface: 'wan2', device: 'lan1', up: true, ...backup } as NetworkInterface]),
        ]}
        busy={false}
        sqmOn={false}
        onUsePort={(device, use) => {
          onUse(device, use);
          return Promise.resolve(true);
        }}
      />
    </TooltipProvider>
  );
}

test('a LAN port becomes the backup after one question', async () => {
  const use = vi.fn();
  const screen = await render(<Card onUse={use} />);
  await expect.element(screen.getByRole('button', { name: 'Use as backup' }).first()).toBeVisible();
  await screen.getByRole('button', { name: 'Use as backup' }).first().click();
  await expect.element(page.getByRole('heading', { name: 'LAN 1 becomes a second internet line' })).toBeVisible();
  expect(use).not.toHaveBeenCalled();
  await page.getByRole('dialog').getByRole('button', { name: 'Use as backup' }).click();
  expect(use).toHaveBeenCalledWith('lan1', 'backup');
});

test('the backup says that it is ready, and can go back to the home network', async () => {
  const use = vi.fn();
  const screen = await render(<Card backup={{}} onUse={use} />);
  await expect.element(screen.getByText('Ready')).toBeVisible();
  // one backup at a time
  expect(screen.getByRole('button', { name: 'Use as backup' }).elements()).toHaveLength(0);
  await screen.getByRole('button', { name: 'Back to LAN' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Back to LAN' }).click();
  expect(use).toHaveBeenCalledWith('lan1', 'lan');
});

test('a second line without an address says so', async () => {
  const screen = await render(<Card backup={{ up: false }} onUse={vi.fn()} />);
  await expect.element(screen.getByText('No address yet')).toBeVisible();
});
