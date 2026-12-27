import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { LanguageField } from '@/features/luci-access/language';
import { AfterUpgradeCard } from '@/features/packages/after-upgrade';
import { FromFileCard, type Outcome } from '@/features/packages/from-file';
import { lostByUpgrade } from '@/features/packages/status';

const router = vi.hoisted(() => ({
  calls: [] as string[],
  packages: {
    enabled: true,
    added: [
      { name: 'htop', file: false },
      { name: 'tachyon', file: true, copy: false },
      { name: 'mine', file: true, copy: true },
    ],
    pending: [] as string[],
    failed: [
      { name: 'tachyon', reason: 'file' },
      { name: 'oldtool', reason: 'ERROR: unable to select packages: oldtool (no such package)' },
    ],
  },
  language: { code: 'auto', busy: false, error: '' },
}));

vi.mock('@/lib/upload', () => ({
  uploadFile: (path: string, file: File) => {
    router.calls.push(`upload ${file.name} to ${path}`);
    return Promise.resolve();
  },
}));
vi.mock('@/lib/ubus', () => ({
  call: (object: string, method: string, args: Record<string, unknown>) => {
    if (method !== 'restore_status' && method !== 'language') router.calls.push(`${method} ${JSON.stringify(args)}`);
    if (method === 'set_restore') router.packages = { ...router.packages, enabled: args['enabled'] === true };
    if (method === 'restore')
      router.packages = { ...router.packages, failed: [], pending: args['again'] === true ? ['oldtool'] : [] };
    if (method === 'set_language') router.language = { code: String(args['code']), busy: false, error: '' };
    if (method === 'install_file')
      return Promise.resolve({ ok: true, output: 'OK', name: 'tachyon', version: '2.0.4', copy: true });
    return Promise.resolve(object === 'milkflint.luci' ? router.language : router.packages);
  },
}));

beforeEach(() => {
  router.calls = [];
});
afterEach(async () => {
  await cleanup();
});

test('it names what was added and what is not back, and tries again', async () => {
  const screen = await render(
    <TooltipProvider>
      <AfterUpgradeCard changed={undefined} />
    </TooltipProvider>,
  );
  await expect.element(screen.getByText(/It was installed from a file/)).toBeVisible();
  await expect.element(screen.getByText(/Its package source does not have it/)).toBeVisible();
  await expect.element(screen.getByText('tachyon · does not come back')).toBeVisible();
  await expect.element(screen.getByText('mine · from a file')).toBeVisible();
  await screen.getByRole('button', { name: 'Try again' }).click();
  await expect.element(screen.getByText('Putting your packages back')).toBeVisible();
  await expect.element(screen.getByText(/Still to do: oldtool/)).toBeVisible();
  await screen.getByRole('switch', { name: 'Put my packages back' }).click();
  await expect.element(screen.getByRole('switch', { name: 'Put my packages back' })).not.toBeChecked();
  expect(router.calls).toEqual(['restore {"again":true}', 'set_restore {"enabled":false}']);
});

test('LuCI gets the language that is chosen', async () => {
  const screen = await render(
    <TooltipProvider>
      <LanguageField />
    </TooltipProvider>,
  );
  const picker = screen.getByRole('combobox', { name: 'LuCI language' });
  await expect.element(picker).toHaveTextContent('Same as the browser');
  await picker.click();
  await screen.getByRole('option', { name: 'Русский' }).click();
  await expect.element(picker).toHaveTextContent('Русский');
  expect(router.calls).toEqual(['set_language {"code":"ru"}']);
});

test('a package from a file is installed after a yes', async () => {
  const done: Outcome[] = [];
  const screen = await render(
    <TooltipProvider>
      <FromFileCard busy={false} onDone={(o) => done.push(o)} />
    </TooltipProvider>,
  );
  const picker = screen.getByLabelText('Package file');
  await picker.upload(new File(['x'], 'tachyon_2.0.4.apk'));
  await expect.element(screen.getByText('Install tachyon_2.0.4.apk?')).toBeVisible();
  expect(router.calls).toEqual([]);
  await screen.getByRole('button', { name: 'Install', exact: true }).click();
  await expect.poll(() => done).toHaveLength(1);
  expect(done[0]?.title).toBe('Installed tachyon. It comes back after an upgrade');
  expect(router.calls).toEqual(['upload tachyon_2.0.4.apk to /tmp/milkflint-package.apk', 'install_file {}']);
});

test('what an upgrade takes away for good', () => {
  expect(lostByUpgrade({ ...router.packages, enabled: true } as never)).toEqual(['tachyon']);
  expect(lostByUpgrade({ ...router.packages, enabled: false } as never)).toEqual(['htop', 'tachyon', 'mine']);
});
