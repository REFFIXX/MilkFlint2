import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  removeSecondPortChanges,
  SECOND,
  secondPort,
  secondPortChanges,
  type SecondPortConfigs,
} from '../src/features/internet/second-port.ts';
import { list, type Section, str } from '../src/lib/api/uci.ts';
import { applied, section } from './uci-fixture.ts';

const BOARD = ['eth1', 'lan1', 'lan2'];
const HOME = section('device', 'br', { type: 'bridge', name: 'br-lan', ports: ['lan1', 'lan2'] });
const router = (
  network: Section[] = [HOME],
  wan: Record<string, string> = {},
): SecondPortConfigs & Record<string, Section[]> => ({
  network: [
    ...network,
    section('interface', 'lan', { proto: 'static', device: 'br-lan' }),
    section('interface', 'wan', { proto: 'dhcp', device: 'eth1', ...wan }),
  ],
  firewall: [
    section('zone', 'z1', { name: 'lan', network: ['lan'] }),
    section('zone', 'z2', { name: 'wan', network: ['wan', 'wan6'] }),
  ],
  // the example that mwan3 brings: `balanced` shares the traffic of wan and wanb
  mwan3: [
    section('interface', 'wan', { enabled: '1', track_ip: ['1.1.1.1'], family: 'ipv4', reliability: '1' }),
    section('interface', 'wanb', { enabled: '0', track_ip: ['1.0.0.1'], family: 'ipv4', reliability: '1' }),
    section('member', 'wan_m1_w3', { interface: 'wan', metric: '1', weight: '3' }),
    section('member', 'wanb_m1_w3', { interface: 'wanb', metric: '1', weight: '3' }),
    section('policy', 'balanced', { use_member: ['wan_m1_w3', 'wanb_m1_w3'] }),
    section('rule', 'default_rule_v4', { dest_ip: '0.0.0.0/0', use_policy: 'balanced', family: 'ipv4' }),
  ],
});
const named = (sections: readonly Section[] | undefined, name: string): Section | undefined =>
  sections?.find((s) => s['.name'] === name);
const use = (c: ReturnType<typeof router>, port = 'lan1') => {
  const result = secondPortChanges(c, BOARD, port);
  assert.ok(result.ok, result.ok ? '' : result.error);
  return applied(c, result.changes) as ReturnType<typeof router>;
};
const refused = (c: SecondPortConfigs, port: string, why: RegExp): void => {
  const result = secondPortChanges(c, BOARD, port);
  assert.ok(!result.ok);
  assert.match(result.error, why);
};

test('the port leaves the home network and becomes a line of its own, behind the firewall', () => {
  const after = use(router());
  assert.deepEqual(list(named(after.network, 'br'), 'ports'), ['lan2']);
  const line = named(after.network, SECOND);
  assert.equal(str(line, 'device'), 'lan1');
  assert.equal(str(line, 'proto'), 'dhcp');
  assert.ok(Number(str(line, 'metric')) > 0, 'after the main line');
  assert.deepEqual(list(named(after.firewall, 'z2'), 'network'), ['wan', 'wan6', SECOND]);
  assert.equal(secondPort(after.network), 'lan1');
});

test('it waits for the main line to fail, and does not share its traffic', () => {
  const { mwan3 } = use(router());
  const members = list(named(mwan3, 'balanced'), 'use_member').map((m) => named(mwan3, m));
  const metric = (name: string): number =>
    Number(
      str(
        members.find((m) => str(m, 'interface') === name),
        'metric',
      ),
    );
  assert.ok(metric(SECOND) > metric('wan'));
  assert.equal(str(named(mwan3, 'wanb'), 'enabled'), '0', 'the example stays off');
});

test('Back to LAN leaves nothing behind', () => {
  const before = router();
  const after = use(before);
  const back = applied(after, removeSecondPortChanges(after)) as ReturnType<typeof router>;
  assert.deepEqual([...list(named(back.network, 'br'), 'ports')].sort(), ['lan1', 'lan2']);
  assert.equal(named(back.network, SECOND), undefined);
  assert.deepEqual(back.firewall, before.firewall);
  // Multi-WAN still runs: without a last resort it would refuse all IPv6 (issue 151)
  const mwan3 = before.mwan3.map((s) => (s['.name'] === 'balanced' ? { ...s, last_resort: 'default' } : s));
  assert.deepEqual(back.mwan3, mwan3);
  assert.deepEqual(removeSecondPortChanges(back), []);
});

test('a port of a guest or VLAN bridge leaves that one too', () => {
  const guest = section('device', 'guest', { type: 'bridge', name: 'br-guest', ports: ['lan1'] });
  const after = use(router([HOME, guest]));
  assert.deepEqual(list(named(after.network, 'guest'), 'ports'), []);
  assert.equal(str(named(after.network, 'guest'), 'bridge_empty'), '1');
});

test('refused, with the reason', () => {
  refused(router(), 'lan9', /not on this router/);
  refused(router(), 'eth1', /“wan” already uses/);
  refused(router([HOME], { proto: 'none' }), 'lan1', /Access Point/);
  refused(use(router()), 'lan2', /second internet connection already/);
  refused(router([section('device', 'br', { type: 'bridge', name: 'br-lan', ports: ['lan1'] })]), 'lan1', /only port/);
  refused(router([HOME, section('interface', 'iptv', { proto: 'dhcp', device: 'lan1.7' })]), 'lan1', /“iptv” already uses/);
  refused(router([HOME, section('bridge-vlan', 'v', { device: 'br-lan', ports: ['lan1:u*'] })]), 'lan1', /VLAN set up by hand/);
  refused({ ...router(), firewall: [] }, 'lan1', /no internet \(wan\) zone/);
});
