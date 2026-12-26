import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flint2Devices } from './flint2-ports.ts';
import {
  type InternetForm,
  type PortRoleResult,
  portRoleChanges,
  sqmFollowPort,
  sqmQueueTo,
  toChanges,
} from '../src/features/internet/model.ts';
import type { Change, Section } from '../src/lib/api/uci.ts';
import { section } from './uci-fixture.ts';

function changesOf(result: PortRoleResult): Change[] {
  if (!result.ok) throw new Error(result.error);
  return result.changes;
}

function network(): Section[] {
  return [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2', 'lan3'] }),
    section('interface', 'wan', { device: 'eth1', proto: 'dhcp' }),
    section('interface', 'wan6', { device: '@wan', proto: 'dhcpv6' }),
  ];
}

test('LAN 3 becomes the internet port and the old WAN joins the bridge', () => {
  const changes = changesOf(portRoleChanges(network(), flint2Devices, 'lan3'));
  const bridge = changes.find((change) => change.op === 'set' && change.section === 'br_lan');
  const wan = changes.find((change) => change.op === 'set' && change.section === 'wan');
  assert.deepEqual(bridge?.op === 'set' ? bridge.values['ports'] : undefined, ['lan1', 'lan2', 'eth1']);
  assert.deepEqual(wan?.op === 'set' ? wan.values : undefined, { device: 'lan3' });
  assert.equal(
    changes.some((change) => change.op === 'set' && change.section === 'wan6'),
    false,
  );
});

test('a provider VLAN moves onto the new port', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan2', 'lan3'] }),
    section('device', 'wan_vlan', { type: '8021q', ifname: 'eth1', vid: '100', name: 'eth1.100' }),
    section('interface', 'wan', { device: 'eth1.100', proto: 'dhcp' }),
    section('interface', 'wan6', { device: 'eth1.100', proto: 'dhcpv6' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const vlan = changes.find((change) => change.op === 'set' && change.section === 'wan_vlan');
  const wan6 = changes.find((change) => change.op === 'set' && change.section === 'wan6');
  const wan = changes.find((change) => change.op === 'set' && change.section === 'wan');
  assert.equal(vlan?.op === 'set' ? vlan.values['name'] : undefined, 'lan3.100');
  assert.equal(vlan?.op === 'set' ? vlan.values['ifname'] : undefined, 'lan3');
  assert.deepEqual(wan?.op === 'set' ? wan.values : undefined, { device: 'lan3.100' });
  assert.deepEqual(wan6?.op === 'set' ? wan6.values : undefined, { device: 'lan3.100' });
});

test('Smart Queue on the old internet port moves with it', () => {
  const queue = section('queue', 'wan', { interface: 'eth1', enabled: '1' });
  const change = sqmFollowPort(network(), queue, 'lan3');
  assert.equal(change?.op === 'set' ? change.values['interface'] : undefined, 'lan3');
});

test('a PPPoE queue stays on the session when the internet port moves', () => {
  const queue = section('queue', 'wan', { interface: 'pppoe-wan', enabled: '1' });
  assert.equal(sqmFollowPort(network(), queue, 'lan3'), undefined);
});

test('a custom MAC and MTU follow the internet port', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2', 'lan3'] }),
    section('device', 'wan_dev', { name: 'eth1', macaddr: '02:11:22:33:44:55', mtu: '1492' }),
    section('interface', 'wan', { device: 'eth1', proto: 'dhcp' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const next = changes.find((change) => change.op === 'add' && change.name === 'lan3_dev');
  const prev = changes.find((change) => change.op === 'unset' && change.section === 'wan_dev');
  assert.deepEqual(next?.op === 'add' ? next.values : undefined, {
    name: 'lan3',
    macaddr: '02:11:22:33:44:55',
    mtu: '1492',
  });
  assert.deepEqual(prev?.op === 'unset' ? prev.options : undefined, ['macaddr', 'mtu']);
});

test('moving WAN without a configured macaddr override does not clone factory MACs', () => {
  const changes = changesOf(portRoleChanges(network(), flint2Devices, 'lan3'));
  assert.equal(
    changes.some((change) => (change.op === 'add' || change.op === 'set') && change.values['macaddr'] !== undefined),
    false,
  );
});

test('a provider VLAN keeps its own configured MAC when moved onto the new port', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan2', 'lan3'] }),
    section('device', 'wan_vlan', {
      type: '8021q',
      ifname: 'eth1',
      vid: '100',
      name: 'eth1.100',
      macaddr: '02:11:22:33:44:55',
    }),
    section('interface', 'wan', { device: 'eth1.100', proto: 'dhcp' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const vlan = changes.find((change) => change.op === 'set' && change.section === 'wan_vlan');
  assert.equal(vlan?.op === 'set' ? vlan.values['name'] : undefined, 'lan3.100');
  assert.equal(vlan?.op === 'set' ? vlan.values['ifname'] : undefined, 'lan3');
  assert.equal(
    changes.some((change) => change.op === 'add' && change.type === 'device'),
    false,
  );
});

test('explicit legacy wan.macaddr moves to the new device and unsets legacy option', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2', 'lan3'] }),
    section('interface', 'wan', { device: 'eth1', proto: 'dhcp', macaddr: '02:11:22:33:44:55' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const next = changes.find((change) => change.op === 'add' && change.name === 'lan3_dev');
  const unsetWan = changes.find((change) => change.op === 'unset' && change.section === 'wan');
  assert.deepEqual(next?.op === 'add' ? next.values : undefined, { name: 'lan3', macaddr: '02:11:22:33:44:55' });
  assert.deepEqual(unsetWan?.op === 'unset' ? unsetWan.options : undefined, ['macaddr']);
});

test('port 01 (eth1) can take the internet role back', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2', 'eth1'] }),
    section('interface', 'wan', { device: 'lan3', proto: 'dhcp' }),
    section('interface', 'wan6', { device: 'lan3', proto: 'dhcpv6' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'eth1'));
  const bridge = changes.find((change) => change.op === 'set' && change.section === 'br_lan');
  const wan = changes.find((change) => change.op === 'set' && change.section === 'wan');
  const wan6 = changes.find((change) => change.op === 'set' && change.section === 'wan6');
  assert.deepEqual(bridge?.op === 'set' ? bridge.values['ports'] : undefined, ['lan1', 'lan2', 'lan3']);
  assert.deepEqual(wan?.op === 'set' ? wan.values : undefined, { device: 'eth1' });
  assert.deepEqual(wan6?.op === 'set' ? wan6.values : undefined, { device: 'eth1' });
});

test('a missing LAN bridge is refused', () => {
  const result = portRoleChanges([section('interface', 'wan', { device: 'eth1' })], flint2Devices, 'lan1');
  assert.deepEqual(result, { ok: false, error: 'The LAN bridge is missing, so this port was left as it is.' });
});

test('a port that is not on this board is refused', () => {
  const result = portRoleChanges(network(), flint2Devices, 'sfp');
  assert.equal(result.ok, false);
});

test('base-port MTU moves even when a provider VLAN is active', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan2', 'lan3'] }),
    section('device', 'wan_dev', { name: 'eth1', mtu: '1508' }),
    section('device', 'wan_vlan', { type: '8021q', ifname: 'eth1', vid: '100', name: 'eth1.100' }),
    section('interface', 'wan', { device: 'eth1.100', proto: 'pppoe' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const next = changes.find((change) => change.op === 'add' && change.name === 'lan3_dev');
  const prev = changes.find((change) => change.op === 'unset' && change.section === 'wan_dev');
  assert.deepEqual(next?.op === 'add' ? next.values : undefined, { name: 'lan3', mtu: '1508' });
  assert.deepEqual(prev?.op === 'unset' ? prev.options : undefined, ['mtu']);
});

test('AP mode refuses moving the internet port', () => {
  const apSections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2', 'eth1'] }),
    section('interface', 'wan', { device: 'eth1', proto: 'none' }),
  ];
  const res = portRoleChanges(apSections, flint2Devices, 'lan1');
  assert.equal(res.ok, false);
  const noDev = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan1', 'lan2'] }),
    section('interface', 'wan', { proto: 'dhcp' }),
  ];
  assert.equal(portRoleChanges(noDev, flint2Devices, 'lan1').ok, false);
});

test('toChanges unsets stale base-port macaddr when enabling a VLAN and clearing custom MAC', () => {
  const before: InternetForm = {
    proto: 'dhcp',
    username: '',
    password: '',
    ipaddr: '',
    netmask: '255.255.255.0',
    gateway: '',
    staticDns: '',
    ipv6: true,
    wan6Exists: true,
    wan6Device: 'eth1',
    port: 'eth1',
    vlan: '',
    vlanSection: undefined,
    clientIdMode: 'text',
    clientId: '',
    macaddr: '02:11:22:33:44:55',
    devSection: 'wan_dev',
    sqmQueue: undefined,
  };
  const next: InternetForm = { ...before, vlan: '911', macaddr: '' };
  const changes = toChanges(next, before);
  assert.ok(
    changes.some((c) => c.op === 'unset' && c.config === 'network' && c.section === 'wan_dev' && c.options.includes('macaddr')),
  );
});

test('sqmQueueTo returns port.vlan when switching pppoe to dhcp/static with a VLAN ID set', () => {
  const before: InternetForm = {
    proto: 'pppoe',
    username: 'u',
    password: 'p',
    ipaddr: '',
    netmask: '255.255.255.0',
    gateway: '',
    staticDns: '',
    ipv6: true,
    wan6Exists: true,
    wan6Device: '@wan',
    port: 'eth1',
    vlan: '911',
    vlanSection: 'wan_vlan',
    clientIdMode: 'text',
    clientId: '',
    sqmQueue: section('queue', 'wan', { interface: 'pppoe-wan', enabled: '1' }),
  };
  const next: InternetForm = { ...before, proto: 'dhcp' };
  assert.equal(sqmQueueTo(next, before), 'eth1.911');
});

test('implicit VLAN transfers explicit legacy wan.macaddr onto the VLAN device instead of leaving it on wan', () => {
  const sections = [
    section('device', 'br_lan', { name: 'br-lan', type: 'bridge', ports: ['lan2', 'lan3'] }),
    section('interface', 'wan', { device: 'eth1.100', proto: 'dhcp', macaddr: '02:11:22:33:44:55' }),
  ];
  const changes = changesOf(portRoleChanges(sections, flint2Devices, 'lan3'));
  const wan = changes.find((change) => change.op === 'set' && change.section === 'wan');
  const vlan = changes.find((change) => change.op === 'add' && change.name === 'wan_vlan');
  assert.equal(wan?.op === 'set' ? wan.values['macaddr'] : undefined, undefined);
  assert.deepEqual(vlan?.op === 'add' ? vlan.values : undefined, {
    type: '8021q',
    ifname: 'lan3',
    vid: '100',
    name: 'lan3.100',
    macaddr: '02:11:22:33:44:55',
  });
});

test('a port that carries another connection, such as a second internet line, is left alone', () => {
  for (const device of ['lan3', 'lan3.7']) {
    const result = portRoleChanges(
      [...network(), section('interface', 'wanb', { device, proto: 'dhcp' })],
      flint2Devices,
      'lan3',
    );
    assert.ok(!result.ok && result.error.includes('wanb'), device);
  }
  assert.ok(
    portRoleChanges([...network(), section('interface', 'wanb', { device: 'lan2', proto: 'dhcp' })], flint2Devices, 'lan3').ok,
  );
});
