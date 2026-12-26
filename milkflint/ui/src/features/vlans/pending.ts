// What someone clicked on the cards of VLANs & Ports and did not save yet: ports and Wi-Fi that move
// to another network.
import { type Change, list } from '../../lib/api/uci.ts';
import { isGuestSsid, nextWifiNetwork, type VlanState } from './model.ts';

export interface PendingMap {
  /** port device -> target vlan network id (untagged) */
  ports: Record<string, string>;
  /** ssid -> target vlan network id */
  ssids: Record<string, string>;
}

export const EMPTY_PENDING: PendingMap = { ports: {}, ssids: {} };

export function effectiveUntaggedOwner(port: string, state: VlanState, pending: PendingMap): string | undefined {
  if (port === state.wanPort) return undefined;
  if (pending.ports[port] !== undefined) return pending.ports[port];
  return state.networks.find((n) => n.untaggedPorts.includes(port))?.id;
}

export function effectiveSsidOwner(groupKey: string, state: VlanState, pending: PendingMap): string | undefined {
  if (pending.ssids[groupKey] !== undefined) return pending.ssids[groupKey];
  const group = state.ssids.find((g) => g.key === groupKey);
  if (group === undefined) return undefined;
  return state.networks.find((n) => group.networks.includes(n.id))?.id;
}

/** The changes that save them. */
export function buildPendingChanges(state: VlanState, pending: PendingMap): Change[] {
  const changes: Change[] = [];

  // Recompute bridge port arrays only for networks whose untagged membership changed.
  const touchedNets = new Set<string>();
  for (const [port, nextId] of Object.entries(pending.ports)) {
    const prevId = state.networks.find((n) => n.untaggedPorts.includes(port))?.id;
    if (prevId !== nextId) {
      if (prevId !== undefined) touchedNets.add(prevId);
      touchedNets.add(nextId);
    }
  }

  for (const net of state.networks) {
    if (!touchedNets.has(net.id)) continue;
    const nextUntagged = state.ports
      .filter((p) => !p.isWan && effectiveUntaggedOwner(p.device, state, pending) === net.id)
      .map((p) => p.device);
    const rawEntries =
      net.bridgeSection === undefined
        ? []
        : list(
            state.networkSections.find((s) => s['.name'] === net.bridgeSection),
            'ports',
          );
    const knownSet = new Set(state.ports.map((p) => p.device));
    const preservedEntries = rawEntries.filter((entry) => !knownSet.has(entry));
    const merged = [...new Set([...nextUntagged, ...preservedEntries])];
    if (net.bridgeSection !== undefined) {
      if (merged.length === 0) {
        changes.push({ op: 'unset', config: 'network', section: net.bridgeSection, options: ['ports'] });
      } else {
        changes.push({ op: 'set', config: 'network', section: net.bridgeSection, values: { ports: merged } });
      }
    } else {
      changes.push({
        op: 'add',
        config: 'network',
        type: 'device',
        name: net.bridgeName.replace(/[^a-zA-Z0-9_]/g, '_'),
        values: { type: 'bridge', name: net.bridgeName, bridge_empty: '1', ...(merged.length > 0 ? { ports: merged } : {}) },
      });
    }
  }

  // Recompute wifi-iface network bindings for moved SSID groups.
  const managedIds = new Set(state.networks.map((n) => n.id));
  const mainId = state.networks.find((n) => n.kind === 'main')?.id ?? 'lan';
  for (const [groupKey, nextId] of Object.entries(pending.ssids)) {
    const group = state.ssids.find((g) => g.key === groupKey);
    if (group === undefined || isGuestSsid(group)) continue;
    const prevId = state.networks.find((n) => group.networks.includes(n.id))?.id;
    if (prevId === nextId) continue;
    for (const secName of group.sections) {
      const sec = state.wirelessSections.find((s) => s['.name'] === secName);
      if (sec === undefined) continue;
      const currentNets = list(sec, 'network');
      const network =
        nextId === mainId && prevId !== undefined
          ? nextWifiNetwork(currentNets, { remove: prevId, fallback: mainId })
          : nextWifiNetwork(currentNets, { add: nextId, managedIds });
      changes.push({ op: 'set', config: 'wireless', section: secName, values: { network } });
    }
  }

  return changes;
}
