// Hundreds of random edits of VLANs & Ports, each on what the one before left on the router. The
// rules at the end of each step must hold whatever a person clicks. A failure prints the seed and the steps, so the same run can be played again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deleteVlanChanges,
  draftFromVlan,
  newVlanDraft,
  parseVlanState,
  type RawVlanInputs,
  saveVlanChanges,
  validateVlanDraft,
  type VlanDraft,
  type VlanState,
} from '../src/features/vlans/model.ts';
import { buildPendingChanges } from '../src/features/vlans/pending.ts';
import { type Section, list } from '../src/lib/api/uci.ts';
import { applied, section } from './uci-fixture.ts';

const PORTS = ['p1', 'p2', 'p3', 'p4'];
const RUNS = Number(process.env['RUNS'] ?? 150);
const STEPS = 12;

type Configs = Record<'network' | 'dhcp' | 'firewall' | 'wireless' | 'milkflint', Section[]>;

const fresh = (): Configs => ({
  network: [
    section('interface', 'loopback', { proto: 'static', device: 'lo', ipaddr: '127.0.0.1' }),
    section('device', 'br_lan', { type: 'bridge', name: 'br-lan', ports: PORTS }),
    section('interface', 'lan', { proto: 'static', device: 'br-lan', ipaddr: '192.168.1.1', netmask: '255.255.255.0' }),
    section('interface', 'wan', { proto: 'dhcp', device: 'wan0' }),
    section('interface', 'other', { proto: 'none', device: 'br-other' }),
    section('device', 'br_guest', { type: 'bridge', name: 'br-guest', bridge_empty: '1' }),
    section('interface', 'guest', { proto: 'static', device: 'br-guest', ipaddr: '192.168.9.1', netmask: '255.255.255.0' }),
  ],
  dhcp: [
    section('dhcp', 'lan', { interface: 'lan', start: '100', limit: '150', leasetime: '12h' }),
    section('dhcp', 'guest', { interface: 'guest', start: '100', limit: '150', leasetime: '2h', dhcpv4: 'server' }),
  ],
  firewall: [
    section('defaults', 'cfg_defaults', { forward: 'REJECT' }),
    section('zone', 'zone_lan', { name: 'lan', network: ['lan'], input: 'ACCEPT', output: 'ACCEPT', forward: 'ACCEPT' }),
    section('zone', 'zone_wan', { name: 'wan', network: ['wan'], input: 'REJECT', output: 'ACCEPT', forward: 'DROP' }),
    section('zone', 'zone_guest', { name: 'guest', network: ['guest'], input: 'REJECT', output: 'ACCEPT', forward: 'REJECT' }),
    section('rule', 'guest_dhcp', { name: 'Guest DHCP', src: 'guest', proto: 'udp', dest_port: ['67', '68'], target: 'ACCEPT' }),
    section('rule', 'mine', { name: 'My own rule', src: 'lan', dest: 'wan', proto: 'tcp', dest_port: '25', target: 'REJECT' }),
  ],
  wireless: [
    section('wifi-device', 'radio0', { band: '2g' }),
    section('wifi-iface', 'home', { device: 'radio0', mode: 'ap', ssid: 'Home', network: ['lan'] }),
    section('wifi-iface', 'iot', { device: 'radio0', mode: 'ap', ssid: 'IoT', network: ['lan', 'other'] }),
    section('wifi-iface', 'visit', { device: 'radio0', mode: 'ap', ssid: 'Visit', network: ['guest'] }),
  ],
  milkflint: [section('guest_network', 'guest', { kind: 'guests' })],
});

const load = (c: Configs): VlanState =>
  parseVlanState({
    ...c,
    devices: {},
    interfaces: [],
    builtin: [{ device: 'wan0', role: 'wan' }, ...PORTS.map((device) => ({ device, role: 'lan' as const }))],
  } satisfies RawVlanInputs);

/** The same numbers again for the same seed. */
function dice(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * n);
  };
}

function edit(d: VlanDraft, roll: (n: number) => number, state: VlanState): VlanDraft {
  const some = (): string[] => PORTS.filter(() => roll(3) === 0);
  const untaggedPorts = roll(2) === 0 ? d.untaggedPorts : some();
  const taggedPorts = (roll(2) === 0 ? d.taggedPorts : some()).filter((p) => !untaggedPorts.includes(p));
  return {
    ...d,
    untaggedPorts,
    taggedPorts,
    ssids: roll(2) === 0 ? d.ssids : state.ssids.filter(() => roll(3) === 0).map((g) => g.key),
    internetAccess: roll(2) === 0,
    isolateFromLans: roll(2) === 0,
    blockRouterAdmin: roll(2) === 0,
    blockWanSubnet: roll(3) === 0,
    dhcpEnabled: roll(4) !== 0,
  };
}

test('random edits of the VLANs never lose a port, a guest network, or a rule of somebody else', () => {
  for (let seed = 1; seed <= RUNS; seed++) {
    const roll = dice(seed * 7919);
    let now = fresh();
    const steps: string[] = [];
    const say = (text: string): string => `${text}\nseed ${String(seed)}:\n  ${steps.join('\n  ')}`;
    const save = (what: string, changes: ReturnType<typeof saveVlanChanges>): void => {
      steps.push(what);
      try {
        now = applied(now, changes) as Configs;
      } catch (e) {
        assert.fail(say(String(e)));
      }
    };
    const rules = (): void => {
      const state = load(now);
      for (const p of PORTS) {
        const plain = state.networks.filter((n) => n.untaggedPorts.includes(p));
        assert.ok(plain.length <= 1, say(`${p} is in ${plain.map((n) => n.id).join(' and ')} without a tag`));
        assert.ok(
          state.networks.some((n) => n.untaggedPorts.includes(p) || n.taggedPorts.includes(p)),
          say(`${p} is in no network`),
        );
      }
      for (const s of now.wireless)
        if (s['.type'] === 'wifi-iface') {
          const ids = list(s, 'network');
          assert.ok(ids.length > 0, say(`the Wi-Fi ${s['.name']} has no network`));
          for (const id of ids)
            assert.ok(
              now.network.some((n) => n['.name'] === id),
              say(`${s['.name']} is in ${id}, which is gone`),
            );
        }
      assert.deepEqual(
        list(
          now.wireless.find((s) => s['.name'] === 'visit'),
          'network',
        ),
        ['guest'],
        say('the guest Wi-Fi moved'),
      );
      assert.ok(
        list(
          now.wireless.find((s) => s['.name'] === 'iot'),
          'network',
        ).includes('other'),
        say('a Wi-Fi lost the network of somebody else'),
      );
      for (const own of ['mine', 'guest_dhcp', 'zone_guest'])
        assert.deepEqual(
          now.firewall.find((s) => s['.name'] === own),
          fresh().firewall.find((s) => s['.name'] === own),
          say(`${own} changed`),
        );
      const names = [...now.network, ...now.dhcp.map((s) => ({ ...s, '.name': `dhcp ${s['.name']}` }))].map((s) => s['.name']);
      assert.equal(new Set(names).size, names.length, say('a section is there twice'));
      const rulesOnce = now.firewall.map((s) => s['.name']);
      assert.equal(new Set(rulesOnce).size, rulesOnce.length, say('a firewall section is there twice'));
      const zones = new Set(now.firewall.filter((s) => s['.type'] === 'zone').map((s) => s['name']));
      for (const f of now.firewall)
        for (const side of ['src', 'dest'] as const)
          if (f[side] !== undefined && f['.type'] !== 'zone')
            assert.ok(zones.has(f[side]), say(`${f['.name']} is about the zone ${String(f[side])}, which is gone`));
    };

    for (let step = 0; step < STEPS; step++) {
      const state = load(now);
      const own = state.networks.filter((n) => n.kind === 'custom');
      const pick = own[roll(Math.max(1, own.length))];
      const what = roll(6);
      if (what <= 1 || pick === undefined) {
        const draft = edit(newVlanDraft(state), roll, state);
        if (Object.keys(validateVlanDraft(draft, state)).length > 0) continue;
        save(`new ${draft.vid}: ${JSON.stringify(draft)}`, saveVlanChanges(draft, state));
      } else if (what === 2) {
        const draft = edit(draftFromVlan(pick, state), roll, state);
        if (Object.keys(validateVlanDraft(draft, state)).length > 0) continue;
        save(`edit ${pick.id}: ${JSON.stringify(draft)}`, saveVlanChanges(draft, state));
      } else if (what === 3) {
        save(`delete ${pick.id}`, deleteVlanChanges(pick, state));
      } else if (what === 4) {
        const port = PORTS[roll(PORTS.length)] ?? 'p1';
        const target = roll(3) === 0 ? 'lan' : pick.id;
        // the page keeps a port that carries another VLAN with a tag
        if (state.networks.some((n) => n.id !== target && n.taggedPorts.includes(port))) continue;
        save(`${port} to ${target}`, buildPendingChanges(state, { ports: { [port]: target }, ssids: {} }));
      } else {
        const group = state.ssids[roll(state.ssids.length)];
        if (group !== undefined)
          save(`${group.key} to ${pick.id}`, buildPendingChanges(state, { ports: {}, ssids: { [group.key]: pick.id } }));
      }
      rules();
    }

    // and all of it can be taken away again
    for (let state = load(now); ; state = load(now)) {
      const net = state.networks.find((n) => n.kind === 'custom');
      if (net === undefined) break;
      save(`delete ${net.id}`, deleteVlanChanges(net, state));
      rules();
    }
    const home = load(now).networks.find((n) => n.id === 'lan');
    assert.deepEqual([...(home?.untaggedPorts ?? [])].sort(), PORTS, say('not every port came home'));
    for (const [config, before] of Object.entries(fresh()))
      assert.deepEqual(
        now[config as keyof Configs].map((s) => s['.name']).sort(),
        before.map((s) => s['.name']).sort(),
        say(`${config} is not as it was`),
      );
  }
});
