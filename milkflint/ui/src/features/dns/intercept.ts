// The DNS page's "catch devices with their own DNS": a port forward (fw4
// redirect) that sends DNS from a zone's devices to the router, whatever
// server they asked. fw4 takes one source zone per redirect, so there's one
// for the home network and one for each guest network's zone and the
// Remote access zone. The home network's is the switch: while it's on, the
// DNS page makes one for every such zone there is, the Guest Wi-Fi and
// Remote access pages make one for a zone they set up, and their Remove
// takes it out with the rest of the zone. Those zones' own rules already let
// DNS through to the router.
import { bool, type Change, list, type Section, str } from '@/lib/api/uci';
import { SERVER } from '../remote-access/sections';
import { GUEST_IDS, type GuestId, isGuestNetwork } from '../wifi-guest/guest';

/** The home network's (its old name, kept so the switch reads what's there). */
export const INTERCEPT = 'milkflint_dns_intercept';

export type InterceptZone = 'lan' | GuestId | typeof SERVER | `vlan${number}` | (string & {});

/** Discover custom VLAN firewall zone names (both `vlan<ID>` and custom-named zones from `milkflint` `vlan` sections). */
export function customVlanInterceptZones(firewall: readonly Section[], milkflint: readonly Section[] = []): string[] {
  const vlanIds = new Set(milkflint.filter((s) => s['.type'] === 'vlan').map((s) => s['.name']));
  const out = new Set<string>();
  for (const s of firewall) {
    if (s['.type'] !== 'zone') continue;
    const name = str(s, 'name');
    if (name === undefined || !/^[A-Za-z0-9_]+$/.test(name)) continue;
    if (name === 'lan' || name === 'wan' || name === SERVER || isGuestNetwork(name)) continue;
    const nets = list(s, 'network');
    if (/^vlan\d{1,4}$/.test(name) || vlanIds.has(name) || nets.some((n) => vlanIds.has(n))) {
      out.add(name);
    }
  }
  return [...out];
}

/** True for any zone name managed by DNS intercept (lan, guest*, wg_in, vlan<ID>, or discovered custom VLAN zones). */
export function isInterceptZone(name: string | undefined, extraZones?: ReadonlySet<string>): name is InterceptZone {
  if (name === undefined) return false;
  return (
    name === 'lan' || isGuestNetwork(name) || name === SERVER || /^vlan\d{1,4}$/.test(name) || extraZones?.has(name) === true
  );
}

/** milkflint_dns_intercept, milkflint_dns_intercept_guest2, milkflint_dns_intercept_vlan44… */
export function interceptSection(zone: InterceptZone): string {
  return zone === 'lan' ? INTERCEPT : `${INTERCEPT}_${zone}`;
}

/** Every built-in section name an intercept can have (custom VLANs match via isInterceptSection). */
export const INTERCEPT_SECTIONS: readonly string[] = (['lan', ...GUEST_IDS, SERVER] as const).map(interceptSection);

/** True for built-in and custom-VLAN DNS intercept redirects (`milkflint_dns_intercept*`). */
export function isInterceptSection(name: string): boolean {
  return name === INTERCEPT || name.startsWith(`${INTERCEPT}_`);
}

/** The switch: the home network's redirect is there and on. */
export function interceptOn(firewall: readonly Section[]): boolean {
  const s = firewall.find((x) => x['.name'] === INTERCEPT);
  return s !== undefined && bool(s, 'enabled', true);
}

export function addIntercept(zone: InterceptZone): Change {
  // Intercept DNS (MilkFlint), Intercept DNS Guest2 (MilkFlint), Intercept DNS Remote access (MilkFlint), Intercept DNS VLAN 44 (MilkFlint)…
  const which =
    zone === 'lan'
      ? ''
      : zone === SERVER
        ? ' Remote access'
        : /^vlan\d{1,4}$/.test(zone)
          ? ` VLAN ${zone.slice(4)}`
          : ` ${zone.charAt(0).toUpperCase()}${zone.slice(1)}`;
  return {
    op: 'add',
    config: 'firewall',
    type: 'redirect',
    name: interceptSection(zone),
    values: {
      name: `Intercept DNS${which} (MilkFlint)`,
      src: zone,
      src_dport: '53',
      proto: 'tcp udp',
      target: 'DNAT',
      family: 'any',
    },
  };
}
