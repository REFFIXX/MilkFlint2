import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { MemoryCard } from '@/features/tuning/memory-card';
import type * as Ubus from '@/lib/ubus';

vi.mock('@/lib/ubus', async (importOriginal) => ({
  ...(await importOriginal<typeof Ubus>()),
  call: () => Promise.resolve({ busy: false, page: '', ok: false, error: '' }),
}));

afterEach(async () => {
  await cleanup();
});
const show = (total: number, zram: number, addon: boolean) =>
  render(<MemoryCard memory={{ total, zram, zram_used: 12 }} onDone={() => undefined} addon={addon} />);

test('a small router is offered it, a big one and MilkFlint are not', async () => {
  const small = await show(256, 0, true);
  await expect.element(small.getByRole('button', { name: 'Install Compressed memory' })).toBeVisible();
  await cleanup();
  for (const [total, addon] of [
    [1024, true],
    [256, false],
  ] as const) {
    const other = await show(total, 0, addon);
    expect(other.container.textContent).toBe('');
    await cleanup();
  }
});

test('on, it says how much', async () => {
  const screen = await show(256, 115, true);
  await expect.element(screen.getByText('12 of 115 MB in use.')).toBeVisible();
  await expect.element(screen.getByRole('link', { name: 'Software & Packages' })).toBeVisible();
});
