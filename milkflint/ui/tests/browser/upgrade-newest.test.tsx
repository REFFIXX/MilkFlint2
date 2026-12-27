// Upgrade, on a firmware: the router looks for the newest release and gets it. Installing stays a choice.
import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { NewestCard } from '@/features/upgrade/newest-card';

const NAME = 'milkflint2-9.9.9-glinet_gl-mt6000-squashfs-sysupgrade.bin';
const router = vi.hoisted((): { calls: string[]; answers: Record<string, unknown> } => ({ calls: [], answers: {} }));
vi.mock('@/lib/ubus', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  call: (_: string, method: string) => {
    router.calls.push(method);
    return Promise.resolve(router.answers[method]);
  },
}));

afterEach(async () => {
  await cleanup();
  router.calls = [];
  router.answers = {};
});

test('a newer version: get it, and it goes on to the check of the image', async () => {
  router.answers = {
    newest: { running: '3.2.11', version: '9.9.9', newer: true, image: { name: NAME, size: 1000 }, error: '' },
    fetch_newest: { started: true },
    fetch_status: { busy: false, bytes: 1000, done: true, error: '' },
  };
  const got = vi.fn();
  const screen = await render(<NewestCard releases="https://github.com/x/y/releases" onImage={got} />);
  // it asks nobody until someone presses the button
  expect(router.calls).toEqual([]);
  await screen.getByRole('button', { name: 'Look for a new version' }).click();
  await expect.element(screen.getByText('MilkFlint 9.9.9 is out')).toBeVisible();
  await expect
    .element(screen.getByRole('link', { name: 'What is new' }))
    .toHaveAttribute('href', 'https://github.com/x/y/releases/tag/v9.9.9');
  expect(got).not.toHaveBeenCalled();
  await screen.getByRole('button', { name: 'Get it' }).click();
  await vi.waitFor(() => {
    expect(got).toHaveBeenCalledWith(NAME);
  }, 5000);
  expect(router.calls).toEqual(['newest', 'fetch_newest', 'fetch_status']);
});

test('the newest version is on the router already', async () => {
  router.answers = { newest: { running: '9.9.9', version: '9.9.9', newer: false, error: '' } };
  const screen = await render(<NewestCard releases="x" onImage={() => undefined} />);
  await screen.getByRole('button', { name: 'Look for a new version' }).click();
  await expect.element(screen.getByText('You have the newest version')).toBeVisible();
});

test('a wrong checksum is said, and nothing goes on', async () => {
  router.answers = {
    newest: { running: '3.2.11', version: '9.9.9', newer: true, image: { name: NAME, size: 1000 }, error: '' },
    fetch_newest: { started: true },
    fetch_status: { busy: false, bytes: 0, done: false, error: 'The checksum of the image is wrong, so it was thrown away.' },
  };
  const got = vi.fn();
  const screen = await render(<NewestCard releases="x" onImage={got} />);
  await screen.getByRole('button', { name: 'Look for a new version' }).click();
  await screen.getByRole('button', { name: 'Get it' }).click();
  await expect.element(screen.getByText(/checksum of the image is wrong/)).toBeVisible();
  expect(got).not.toHaveBeenCalled();
});
