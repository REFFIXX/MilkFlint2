// Internet over Wi-Fi: the router joins another Wi-Fi network (a phone, a
// hotel, the neighbour) and uses it as an internet line. That is one wifi-iface
// in client mode, on an interface with DHCP in the firewall's internet zone.
// LuCI's "Join Network" makes the same, so one from there is shown here too.
import { bool, type Change, list, type Section, str } from '@/lib/api/uci';
import { backupChanges, isBackup, withoutBackup } from '../modem/model';
import type { ScannedNetwork } from '../wifi-scan/api';

export const UPLINK = 'wwan';
/** For a router where a modem has that name already. */
const UPLINK_BESIDE = 'wwan_wifi';
const IFACE = 'milk_uplink';
/** milkflint.uplink: the wifi-iface that the guard looks after (files/features/wifi-uplink) */
const GUARD = 'uplink';
/** Higher than the WAN's (0) and a USB modem's (20): used when those have no route. */
const BASE_METRIC = 30;

export type Security = 'none' | 'owe' | 'psk' | 'psk2' | 'sae-mixed' | 'sae';

export const SECURITY: Record<Security, string> = {
  none: 'Open',
  owe: 'Open, encrypted (OWE)',
  psk: 'WPA',
  psk2: 'WPA2',
  'sae-mixed': 'WPA2/WPA3',
  sae: 'WPA3',
};

export interface UplinkConfigs {
  wireless: readonly Section[];
  network: readonly Section[];
  firewall: readonly Section[];
  mwan3: readonly Section[];
  milkflint: readonly Section[];
}

export interface UplinkDraft {
  radio: string;
  ssid: string;
  security: Security;
  key: string;
  /** Multi-WAN moves to it when the main connection stops answering, also while its cable has a link */
  failover: boolean;
}

export interface Uplink extends UplinkDraft {
  /** its wifi-iface */
  section: string;
  /** its interface in the network config */
  network: string;
  enabled: boolean;
}

export type UplinkResult = { ok: true; changes: Change[] } | { ok: false; error: string };

export function needsKey(security: Security): boolean {
  return security !== 'none' && security !== 'owe';
}

function securityOf(encryption: string | undefined): Security {
  const kind = (encryption ?? 'none').split('+')[0] ?? 'none';
  if (kind === 'psk-mixed') return 'psk2';
  return kind in SECURITY ? (kind as Security) : 'psk2';
}

/** How to join a network that was heard, or undefined when it can't be joined with a password. */
export function securityFrom(s: ScannedNetwork['security']): Security | undefined {
  const akm = s.rsn?.akm ?? [];
  const sae = akm.some((a) => a.includes('sae'));
  const psk = akm.some((a) => a.includes('psk'));
  if (sae) return psk ? 'sae-mixed' : 'sae';
  if (psk) return 'psk2';
  if (akm.includes('owe')) return 'owe';
  if (akm.length > 0) return undefined;
  if (s.wpa?.akm.includes('psk') === true) return 'psk';
  return s.privacy || s.wpa ? undefined : 'none';
}

export interface Joinable {
  ssid: string;
  band: ScannedNetwork['band'];
  signal: number | null;
  channel: number;
  /** undefined: a kind that this page can't join (a login with a username, or WEP) */
  security: Security | undefined;
}

/** What was heard, one row for each name on a band, the strongest first. */
export function joinable(networks: readonly ScannedNetwork[]): Joinable[] {
  const best = new Map<string, Joinable>();
  for (const n of networks) {
    if (n.ssid === null || n.ssid === '') continue;
    const id = `${n.band}/${n.ssid}`;
    const seen = best.get(id);
    if (seen !== undefined && (seen.signal ?? -200) >= (n.signal ?? -200)) continue;
    best.set(id, { ssid: n.ssid, band: n.band, signal: n.signal, channel: n.channel, security: securityFrom(n.security) });
  }
  return [...best.values()].sort((a, b) => (b.signal ?? -200) - (a.signal ?? -200));
}

/** A repeater of the home's own network: its Wi-Fi client is in another zone than the internet. It is not ours. */
function atHome(c: UplinkConfigs, s: Section): boolean {
  const network = list(s, 'network')[0] ?? '';
  const zones = c.firewall.filter((z) => z['.type'] === 'zone' && list(z, 'network').includes(network));
  const wan = wanZone(c.firewall);
  return zones.length > 0 && !zones.some((z) => z['.name'] === wan?.['.name'] || bool(z, 'masq'));
}

/** The interface for a new line: not one that a modem has. */
function freeName(c: UplinkConfigs): string {
  const taken = c.network.find((s) => s['.type'] === 'interface' && s['.name'] === UPLINK);
  const usable = taken === undefined || (str(taken, 'proto') === 'dhcp' && str(taken, 'device') === undefined);
  return usable ? UPLINK : UPLINK_BESIDE;
}

export function savedUplink(c: UplinkConfigs): Uplink | undefined {
  const s = c.wireless.find((x) => x['.type'] === 'wifi-iface' && str(x, 'mode') === 'sta' && !atHome(c, x));
  if (s === undefined) return undefined;
  return {
    section: s['.name'],
    network: list(s, 'network')[0] ?? '',
    radio: list(s, 'device')[0] ?? '',
    ssid: str(s, 'ssid') ?? '',
    security: securityOf(str(s, 'encryption')),
    key: str(s, 'key') ?? '',
    enabled: !bool(s, 'disabled'),
    failover: isBackup(c.mwan3, (n) => n === (list(s, 'network')[0] ?? '')),
  };
}

export function validateUplink(d: UplinkDraft): Partial<Record<keyof UplinkDraft, string>> {
  const e: Partial<Record<keyof UplinkDraft, string>> = {};
  if (d.radio === '') e.radio = 'Choose a band.';
  const bytes = new TextEncoder().encode(d.ssid).length;
  if (bytes === 0 || bytes > 32) e.ssid = 'A network name has 1 to 32 characters.';
  if (needsKey(d.security)) {
    const wpa3 = d.security === 'sae';
    if (d.key === '') e.key = 'Enter the password of this network.';
    else if (!wpa3 && !/^([\x20-\x7e]{8,63}|[0-9A-Fa-f]{64})$/.test(d.key)) e.key = 'A Wi-Fi password has 8 to 63 characters.';
  }
  return e;
}

function wanZone(firewall: readonly Section[]): Section | undefined {
  const zones = firewall.filter((s) => s['.type'] === 'zone');
  return zones.find((s) => str(s, 'name') === 'wan') ?? zones.find((s) => list(s, 'network').includes('wan'));
}

export function uplinkChanges(c: UplinkConfigs, d: UplinkDraft): UplinkResult {
  const changes: Change[] = [];
  const saved = savedUplink(c);
  const network = saved?.network !== undefined && saved.network !== '' ? saved.network : freeName(c);

  const own = c.network.find((s) => s['.type'] === 'interface' && s['.name'] === network);
  if (own === undefined) {
    const metrics = c.network
      .filter((s) => s['.type'] === 'interface')
      .map((s) => Number(str(s, 'metric') ?? '0'))
      .filter((n) => Number.isFinite(n));
    changes.push({
      op: 'add',
      config: 'network',
      type: 'interface',
      name: network,
      values: { proto: 'dhcp', metric: String(Math.max(BASE_METRIC, ...metrics.map((n) => n + 10))) },
    });
  }

  const zone = wanZone(c.firewall);
  const zoned = c.firewall.some((s) => s['.type'] === 'zone' && list(s, 'network').includes(network));
  if (!zoned) {
    if (zone === undefined) {
      return {
        ok: false,
        error: 'The firewall has no internet zone (wan), so the router would not be protected. Add it on Firewall first.',
      };
    }
    changes.push({
      op: 'set',
      config: 'firewall',
      section: zone['.name'],
      values: { network: [...list(zone, 'network'), network] },
    });
  }

  const values: Record<string, string> = {
    device: d.radio,
    mode: 'sta',
    network,
    ssid: d.ssid,
    encryption: d.security,
  };
  if (needsKey(d.security)) values['key'] = d.key;
  if (saved === undefined) {
    changes.push({ op: 'add', config: 'wireless', type: 'wifi-iface', name: IFACE, values });
  } else {
    const s = c.wireless.find((x) => x['.name'] === saved.section);
    // what belongs to the network it was on before; another option of the section stays
    const stale = ['key', 'bssid', 'disabled'].filter((o) => values[o] === undefined && s?.[o] !== undefined);
    changes.push({ op: 'set', config: 'wireless', section: saved.section, values });
    if (stale.length > 0) changes.push({ op: 'unset', config: 'wireless', section: saved.section, options: stale });
  }
  const section = saved?.section ?? IFACE;
  const guard = c.milkflint.find((s) => s['.name'] === GUARD);
  if (guard === undefined) {
    changes.push({ op: 'add', config: 'milkflint', type: 'wifi_uplink', name: GUARD, values: { section } });
  } else if (str(guard, 'section') !== section) {
    changes.push({ op: 'set', config: 'milkflint', section: GUARD, values: { section } });
  }
  if (d.failover) {
    const backup = backupChanges(c.mwan3, { uplink: network, what: 'the Wi-Fi line', member: 'wifi_backup', policy: 'wan_wifi' });
    if (!backup.ok) return backup;
    changes.push(...backup.changes);
  } else if (isBackup(c.mwan3, (n) => n === network)) {
    changes.push(...withoutBackup(c.mwan3, (n) => n === network));
  }
  return { ok: true, changes };
}

/** Leave the network. The interface goes too when it is this page's own kind. */
export function removeUplinkChanges(c: UplinkConfigs): Change[] {
  const saved = savedUplink(c);
  if (saved === undefined) return [];
  const changes: Change[] = [{ op: 'delete', config: 'wireless', section: saved.section }];
  changes.push(...withoutBackup(c.mwan3, (n) => n === saved.network));
  if (c.milkflint.some((s) => s['.name'] === GUARD)) changes.push({ op: 'delete', config: 'milkflint', section: GUARD });
  const own = saved.network;
  if (own !== UPLINK && own !== UPLINK_BESIDE) return changes;
  if (c.network.some((s) => s['.type'] === 'interface' && s['.name'] === own)) {
    changes.push({ op: 'delete', config: 'network', section: own });
  }
  for (const z of c.firewall) {
    if (z['.type'] !== 'zone' || !list(z, 'network').includes(own)) continue;
    changes.push({
      op: 'set',
      config: 'firewall',
      section: z['.name'],
      values: { network: list(z, 'network').filter((n) => n !== own) },
    });
  }
  return changes;
}
