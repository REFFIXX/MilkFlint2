// Live Traffic on a router whose image has no country list: a button gets it, and the page says how it goes.
import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-react';
import { CountryList } from '@/features/traffic-flow/country-list';
import type * as Api from '@/features/traffic-flow/api';

const get = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock('@/features/traffic-flow/api', async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  getCountryList: get,
}));

afterEach(async () => {
  await cleanup();
  get.mockReset();
});

test('the button asks for the list once, and waits while the router gets it', async () => {
  get.mockResolvedValue();
  const screen = await render(<CountryList state="" />);
  await screen.getByRole('button', { name: 'Get the country list' }).click();
  expect(get).toHaveBeenCalledTimes(1);
  await screen.rerender(<CountryList state="busy" />);
  await expect.element(screen.getByRole('button', { name: 'Getting it…' })).toBeDisabled();
});

test('what went wrong is said, and one can try again', async () => {
  const screen = await render(<CountryList state="room" />);
  await expect.element(screen.getByText(/not enough room/)).toBeVisible();
  await screen.rerender(<CountryList state="failed" />);
  await expect.element(screen.getByText(/did not work/)).toBeVisible();
  get.mockRejectedValue(new Error('The router could not start the download.'));
  await screen.getByRole('button', { name: 'Get the country list' }).click();
  await expect.element(screen.getByText(/could not start/)).toBeVisible();
});
