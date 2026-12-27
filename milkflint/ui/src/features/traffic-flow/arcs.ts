// What the globe and the flat map both draw: one line for each country and kind of traffic.
import type { TrafficFlow, TrafficProbe } from './api';
import { type TrafficPalette, withAlpha } from './palette';
import { countryCenter } from './world-data';

export interface TrafficArc {
  id: string;
  cc: string;
  country: string;
  lat: number;
  lon: number;
  kind: 'web' | 'quic' | 'dns' | 'gaming' | 'vpn' | 'other' | 'probe';
  weight: number;
  speed: number;
  phase: number;
  label: string;
  detail: string;
  port: number;
}

export interface TrafficMapProps {
  homeCc: string;
  flows: readonly TrafficFlow[];
  probes: readonly TrafficProbe[];
  selectedCc: string | undefined;
  /** flows and probes are only a part of all */
  filtered: boolean;
  paused: boolean;
  onSelectCc: (cc: string | undefined) => void;
  onClearFilters: () => void;
}

/** Where the router is, as [lat, lon]. */
export function homeOf(cc: string): readonly [number, number] {
  const center = countryCenter(cc !== '' ? cc : 'DK');
  return center === undefined ? [56.3, 9.5] : [center[0], center[1]];
}

export function arcColor(kind: TrafficArc['kind'], p: TrafficPalette): { stroke: string; glow: string; dot: string } {
  switch (kind) {
    case 'probe':
      return { stroke: withAlpha(p.probe, 80), glow: withAlpha(p.probe, 45), dot: p.probe };
    case 'quic':
    case 'gaming':
      return { stroke: withAlpha(p.quic, 74), glow: withAlpha(p.quic, 42), dot: p.quic };
    case 'dns':
    case 'vpn':
      return { stroke: withAlpha(p.dns, 76), glow: withAlpha(p.dns, 42), dot: p.dns };
    case 'web':
      return { stroke: withAlpha(p.web, 74), glow: withAlpha(p.web, 45), dot: p.web };
    case 'other':
      return { stroke: withAlpha(p.success, 70), glow: withAlpha(p.success, 40), dot: p.success };
  }
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** The lines, one for each destination country, kind, and port. */
export function buildArcs(flows: readonly TrafficFlow[], probes: readonly TrafficProbe[]): TrafficArc[] {
  const list: TrafficArc[] = [];
  const arcMap = new Map<string, TrafficArc>();

  for (const f of flows) {
    if (f.cc === '') continue;
    const center = countryCenter(f.cc);
    if (center === undefined) continue;
    const kind: TrafficArc['kind'] =
      f.category === 'web' || f.category === 'quic' || f.category === 'dns' || f.category === 'gaming' || f.category === 'vpn'
        ? f.category
        : 'other';
    const key = `${f.cc}:${kind}:${String(f.port)}`;
    const existing = arcMap.get(key);
    const bytes = f.bytesDown + f.bytesUp;
    if (existing !== undefined) {
      existing.weight += Math.max(1, Math.log10(bytes + 10));
      continue;
    }
    const seed = hashSeed(key);
    const arc: TrafficArc = {
      id: key,
      cc: f.cc,
      country: f.country !== '' ? f.country : center[2],
      lat: center[0] + (seed - 0.5) * 3.5,
      lon: center[1] + (hashSeed(key + 'x') - 0.5) * 5.0,
      kind,
      weight: Math.max(1, Math.log10(bytes + 10)),
      speed: 0.18 + seed * 0.22,
      phase: seed,
      label: f.org !== '' ? `${f.org}${f.asn !== '' ? ` · AS${f.asn}` : ''}` : f.country !== '' ? f.country : center[2],
      detail: `${f.proto.toUpperCase()} ${String(f.port)}${f.service !== '' ? ` (${f.service})` : ''} · ${f.device}`,
      port: f.port,
    };
    arcMap.set(key, arc);
    list.push(arc);
    if (list.length >= 34) break;
  }

  for (const p of probes) {
    if (p.cc === '') continue;
    const center = countryCenter(p.cc);
    if (center === undefined) continue;
    const key = `probe:${p.cc}:${String(p.port)}`;
    if (arcMap.has(key)) continue;
    const seed = hashSeed(key);
    const arc: TrafficArc = {
      id: key,
      cc: p.cc,
      country: p.country !== '' ? p.country : center[2],
      lat: center[0] + (seed - 0.5) * 2.5,
      lon: center[1] + (hashSeed(key + 'p') - 0.5) * 3.5,
      kind: 'probe',
      weight: 2,
      speed: 0.34 + seed * 0.18,
      phase: seed,
      label: `Blocked probe · ${p.country !== '' ? p.country : center[2]}`,
      detail: `${p.proto.toUpperCase()} ${String(p.port)}${p.service !== '' ? ` (${p.service})` : ''} from ${p.ip}`,
      port: p.port,
    };
    arcMap.set(key, arc);
    list.push(arc);
    if (list.length >= 46) break;
  }
  return list;
}
