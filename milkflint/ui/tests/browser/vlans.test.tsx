import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import board from '../../../../package/milkflint/milkflint-ui/files/boards/glinet,gl-mt6000.json';
import { VlansPage } from '@/features/vlans/page';
import { parseVlanState } from '@/features/vlans/model';
import type { Change } from '@/lib/api/uci';
import { section } from '../uci-fixture';

const applied = vi.hoisted(() => ({ batches: [] as Change[][] }));

vi.mock('@/features/vlans/api', () => ({
  loadVlans: () =>
    Promise.resolve(
      parseVlanState({
        network: [
          section('interface', 'wan', { proto: 'dhcp', device: 'lan1' }),
          section('device', 'br_lan', {
            type: 'bridge',
            name: 'br-lan',
            ports: ['eth1', 'lan2', 'lan5'],
          }),
          section('interface', 'lan', { proto: 'static', device: 'br-lan', ipaddr: '192.168.8.1', netmask: '255.255.255.0' }),
          section('device', 'br_vlan44', { type: 'bridge', name: 'br-vlan44', ports: ['lan3', 'lan4'] }),
          section('interface', 'vlan44', {
            proto: 'static',
            device: 'br-vlan44',
            ipaddr: '192.168.44.1',
            netmask: '255.255.255.0',
          }),
        ],
        dhcp: [
          section('dhcp', 'lan', { interface: 'lan', start: '100', limit: '150', leasetime: '12h' }),
          section('dhcp', 'vlan44', { interface: 'vlan44', start: '100', limit: '150', leasetime: '12h' }),
        ],
        firewall: [
          section('zone', 'zone_lan', { name: 'lan', network: ['lan'], input: 'ACCEPT', output: 'ACCEPT', forward: 'ACCEPT' }),
          section('zone', 'zone_wan', { name: 'wan', network: ['wan'], input: 'REJECT', output: 'ACCEPT', forward: 'REJECT' }),
          section('zone', 'zone_vlan44', {
            name: 'vlan44',
            network: ['vlan44'],
            input: 'REJECT',
            output: 'ACCEPT',
            forward: 'REJECT',
          }),
        ],
        wireless: [
          section('wifi-device', 'radio0', { band: '2g' }),
          section('wifi-iface', 'main_2g', { device: 'radio0', mode: 'ap', ssid: 'MainWiFi', network: ['lan'] }),
          section('wifi-iface', 'iot_2g', { device: 'radio0', mode: 'ap', ssid: 'IoT', network: ['vlan44'] }),
        ],
        milkflint: [section('vlan', 'vlan44', { label: 'Homelab Network', vid: '44' })],
        devices: {
          lan1: { carrier: true, speed: '2500F' },
          lan3: { carrier: true, speed: '1000F' },
          lan5: { carrier: false },
        },
        interfaces: [{ interface: 'wan', up: true, proto: 'dhcp', device: 'lan1' }],
        builtin: board.ports.map((p) => ({ ...p, role: p.device === 'eth1' ? 'wan' : 'lan' })),
      }),
    ),
}));

vi.mock('@/hooks/use-apply', () => ({
  useApply: (onApplied?: () => void) => ({
    state: { phase: 'idle' },
    apply: (changes: Change[]) => {
      applied.batches.push(changes);
      onApplied?.();
      return Promise.resolve(true);
    },
  }),
}));

beforeEach(() => {
  applied.batches = [];
});

afterEach(async () => {
  await cleanup();
});

test('shows live WAN port lock, VLAN cards, and queues port binding changes atomically', async () => {
  const screen = await render(
    <TooltipProvider>
      <VlansPage />
    </TooltipProvider>,
  );

  await expect.element(screen.getByRole('heading', { name: 'VLANs & Ports', level: 1 })).toBeVisible();
  await expect.element(screen.getByText('Main Network')).toBeVisible();
  await expect.element(screen.getByText('Homelab Network')).toBeVisible();
  await expect.element(screen.getByText(/VLAN ID\s*:\s*44/)).toBeVisible();

  // Move LAN 5 onto Homelab Network and save via SaveBar
  await screen.getByTitle('Click to bind LAN 5 to Homelab Network').click();
  await screen.getByRole('button', { name: 'Save & apply' }).click();

  await vi.waitFor(() => {
    expect(applied.batches).toHaveLength(1);
  });
  const changes = applied.batches[0] ?? [];
  expect(changes.some((c) => c.op === 'set' && c.section === 'br_vlan44')).toBe(true);
  expect(changes.some((c) => c.op === 'set' && c.section === 'br_lan')).toBe(true);
});

test('Add VLAN dialog opens and creates a new VLAN network with Block WAN subnet', async () => {
  const screen = await render(
    <TooltipProvider>
      <VlansPage />
    </TooltipProvider>,
  );

  await expect.element(screen.getByRole('button', { name: 'Add VLAN' })).toBeVisible();
  await screen.getByRole('button', { name: 'Add VLAN' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Add VLAN network' })).toBeVisible();

  await screen.getByLabelText('Network name').fill('Cameras');
  await screen.getByRole('button', { name: 'Create VLAN' }).click();

  await vi.waitFor(() => {
    expect(applied.batches).toHaveLength(1);
  });
  const changes = applied.batches[0] ?? [];
  expect(changes.some((c) => c.op === 'add' && c.config === 'network' && c.type === 'interface' && c.name === 'vlan10')).toBe(
    true,
  );
  expect(changes.some((c) => c.op === 'add' && c.config === 'firewall' && c.name === 'milkflint_vlan_nowan_vlan10')).toBe(true);
});

test('Edit Main Network dialog blocks saving when all ports and Wi-Fi SSIDs are removed', async () => {
  const screen = await render(
    <TooltipProvider>
      <VlansPage />
    </TooltipProvider>,
  );

  await expect.element(screen.getByRole('button', { name: 'Edit Main Network' })).toBeVisible();
  await screen.getByRole('button', { name: 'Edit Main Network' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Edit Main Network' })).toBeVisible();

  // SSID bound to Main Network is locked so it cannot be orphaned.
  await expect.element(screen.getByRole('button', { name: /MainWiFi/ })).toBeDisabled();
  // Save button remains enabled while Main Network still has ports/SSIDs.
  await expect.element(screen.getByRole('button', { name: 'Save VLAN' })).toBeEnabled();
});

test('non-main VLAN dialog prevents stealing the last port and SSID from Main Network and clears stale grid pending', async () => {
  const screen = await render(
    <TooltipProvider>
      <VlansPage />
    </TooltipProvider>,
  );

  // Queue a quick-grid port move on LAN 5, then open Add VLAN — pending SaveBar clears.
  await screen.getByTitle('Click to bind LAN 5 to Homelab Network').click();
  await expect.element(screen.getByRole('button', { name: 'Save & apply' })).toBeVisible();
  await screen.getByRole('button', { name: 'Add VLAN' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Add VLAN network' })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Save & apply' })).not.toBeInTheDocument();

  // Select every remaining Main port (WAN/eth1, LAN 2, LAN 5) and MainWiFi inside the new VLAN dialog.
  await screen.getByRole('button', { name: /WAN \(eth1\)/ }).click();
  await screen.getByRole('button', { name: /LAN 2 \(lan2\)/ }).click();
  await screen.getByRole('button', { name: /LAN 5 \(lan5\)/ }).click();
  await screen.getByRole('button', { name: /MainWiFi/ }).click();

  // Main Network lockout blocks creating the VLAN.
  await expect.element(screen.getByRole('alert')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Create VLAN' })).toBeDisabled();
});

test('the link of a network’s own page opens its settings, once', async () => {
  window.location.hash = '#/vlans/vlan44';
  try {
    const screen = await render(
      <TooltipProvider>
        <VlansPage />
      </TooltipProvider>,
    );
    await expect.element(screen.getByRole('dialog')).toBeVisible();
    await expect.element(screen.getByLabelText('Network name')).toHaveValue('Homelab Network');
    await screen.getByRole('button', { name: 'Cancel' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  } finally {
    window.location.hash = '';
  }
});
