// The Flint 2's ports, from the file its image has.
import { readFileSync } from 'node:fs';
import type { BuiltinPort } from '@/lib/api/network';

const file = new URL('../../../package/milkflint/milkflint-ui/files/boards/glinet,gl-mt6000.json', import.meta.url);
const own = JSON.parse(readFileSync(file, 'utf8')) as { ports: Omit<BuiltinPort, 'role'>[] };

export const flint2Ports: readonly BuiltinPort[] = own.ports.map((p) => ({ ...p, role: p.device === 'eth1' ? 'wan' : 'lan' }));
export const flint2Devices: readonly string[] = flint2Ports.map((p) => p.device);
