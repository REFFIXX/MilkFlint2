// Makes an answer that a zod schema accepts, and that a real router seldom
// gives: lists that are empty, things that are left out, zeros, huge numbers,
// long names, and other alphabets. The same seed gives the same answer.
import type { z } from 'zod';

interface Def {
  type: string;
  shape?: Record<string, z.ZodType>;
  element?: z.ZodType;
  innerType?: z.ZodType;
  valueType?: z.ZodType;
  options?: readonly z.ZodType[];
  values?: readonly unknown[];
  entries?: Record<string, unknown>;
  items?: readonly z.ZodType[];
  in?: z.ZodType;
  getter?: () => z.ZodType;
}

const STRINGS = [
  '',
  ' ',
  '0',
  '1',
  '-1',
  'lan',
  'wan',
  'br-lan',
  'radio0',
  '192.168.1.1',
  '192.168.1.0/24',
  'fe80::1',
  '02:00:00:00:00:01',
  'null',
  'Åse’s 📱',
  'مرحبا',
  'a'.repeat(300),
  'a_b',
  '<b>x</b>',
  'one two',
  '99999999999999999999',
  '08:30',
  '2026-02-30',
];
const NUMBERS = [0, 1, -1, 2, 5, 80, 443, 1500, 65535, 1_800_000_000, 2 ** 53 - 1];
const KEYS = ['lan', 'wan', 'radio0', 'main', 'cfg01', '02:00:00:00:00:01', '192.168.1.1', '__proto__x', 'a.b', 'global'];

function dice(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function odd(schema: z.ZodType, seed: string): unknown {
  const roll = dice(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)] as T;

  const make = (s: z.ZodType, depth: number): unknown => {
    const def = s.def as unknown as Def;
    const inner = (): unknown => (def.innerType === undefined ? undefined : fit(def.innerType, depth));
    switch (def.type) {
      case 'object': {
        const out: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(def.shape ?? {})) {
          const v = fit(value, depth + 1);
          if (v !== undefined) out[key] = v;
        }
        return out;
      }
      case 'string':
        return pick(STRINGS);
      case 'number':
      case 'int':
        return pick(NUMBERS);
      case 'boolean':
        return roll() < 0.5;
      case 'null':
        return null;
      case 'array': {
        const n = depth > 5 ? 0 : pick([0, 1, 2, 5]);
        return Array.from({ length: n }, () => (def.element === undefined ? null : fit(def.element, depth + 1)));
      }
      case 'record': {
        const out: Record<string, unknown> = {};
        const n = depth > 5 ? 0 : pick([0, 1, 3]);
        for (let i = 0; i < n; i++) out[pick(KEYS)] = def.valueType === undefined ? null : fit(def.valueType, depth + 1);
        return out;
      }
      case 'tuple':
        return (def.items ?? []).map((i) => fit(i, depth + 1));
      case 'optional':
      case 'default':
      case 'prefault':
        return roll() < 0.4 ? undefined : inner();
      case 'nullable':
        return roll() < 0.4 ? null : inner();
      case 'readonly':
      case 'nonoptional':
      case 'catch':
        return inner();
      case 'union':
        return fit(pick(def.options ?? []), depth);
      case 'literal':
        return pick(def.values ?? []);
      case 'enum':
        return pick(Object.values(def.entries ?? {}));
      case 'pipe':
        return def.in === undefined ? undefined : fit(def.in, depth);
      case 'lazy':
        return def.getter === undefined ? undefined : fit(def.getter(), depth);
      default:
        return pick([undefined, null, '', 0, {}, []]);
    }
  };

  // a value that the schema itself takes: a refinement (a port, a MAC) can refuse one
  const fit = (s: z.ZodType, depth: number): unknown => {
    let v: unknown;
    for (let i = 0; i < 12; i++) {
      v = make(s, depth);
      if (s.safeParse(v).success) return v;
    }
    return v;
  };
  return fit(schema, 0);
}
