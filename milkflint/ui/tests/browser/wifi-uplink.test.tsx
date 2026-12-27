import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import type * as Api from '@/features/wifi-uplink/api';
import { WifiUplinkCard } from '@/features/wifi-uplink/card';

const router = vi.hoisted((): { data: unknown } => ({ data: undefined }));
vi.mock('@/features/wifi-uplink/api', async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  loadUplink: () => Promise.resolve(router.data),
}));

const saved = {
  section: 'milk_uplink',
  network: 'wwan',
  radio: 'radio0',
  ssid: 'Phone',
  security: 'psk2',
  key: 'phone-password',
  failover: true,
  enabled: true,
};
const wwan = (up: boolean, address?: string): unknown => ({
  interface: 'wwan',
  up,
  proto: 'dhcp',
  'ipv4-address': address === undefined ? [] : [{ address, mask: 24 }],
});
const lan = { interface: 'lan', up: true, proto: 'static', 'ipv4-address': [{ address: '192.168.1.1', mask: 24 }] };
const base = {
  configs: { wireless: [], network: [], firewall: [], mwan3: [], milkflint: [] },
  saved,
  radios: [{ name: 'radio0', band: '2g', enabled: true }],
  interfaces: [lan, wwan(false)],
  link: undefined as unknown,
  service: { installed: true, enabled: true, running: true },
};

beforeEach(() => {
  router.data = base;
});
afterEach(async () => {
  await cleanup();
});
const show = () =>
  render(
    <TooltipProvider>
      <WifiUplinkCard />
    </TooltipProvider>,
  );

test('away: it says so, also when the radio shows an address of its own', async () => {
  router.data = { ...base, link: { bssid: '42:00:00:00:00:00' } };
  const screen = await show();
  await expect.element(screen.getByText('Not joined')).toBeVisible();
  await expect.element(screen.getByText(/your own Wi-Fi goes on/)).toBeVisible();
});

test('joined and without an address, then ready', async () => {
  router.data = { ...base, link: { bssid: '02:00:00:00:00:09', signal: -40 } };
  const first = await show();
  await expect.element(first.getByText('Waiting for an address')).toBeVisible();
  await cleanup();
  router.data = {
    ...base,
    interfaces: [lan, wwan(true, '10.77.0.50')],
    link: { bssid: '02:00:00:00:00:09', signal: -40 },
  };
  const second = await show();
  await expect.element(second.getByText('Ready')).toBeVisible();
  await expect.element(second.getByText(/10\.77\.0\.50/)).toBeVisible();
});

test('the same addresses on both sides are a warning', async () => {
  router.data = { ...base, interfaces: [lan, wwan(true, '192.168.1.77')], link: { signal: -40 } };
  const screen = await show();
  await expect.element(screen.getByText('Both networks use the same addresses')).toBeVisible();
});

test('a router without Wi-Fi has no card', async () => {
  router.data = { ...base, saved: undefined, radios: [] };
  const screen = await show();
  await new Promise((done) => setTimeout(done, 300));
  await expect.element(screen.getByText('Internet over Wi-Fi')).not.toBeInTheDocument();
});
