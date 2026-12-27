// The Terminal page with a small shell of its own instead of a router.
import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { TerminalPage } from '@/features/terminal/page';
import { fromBase64, toBase64 } from '@/features/terminal/shell';
import { terminalColors } from '@/theme/terminal';

const router = vi.hoisted(() => ({
  text: new Uint8Array(),
  typed: '',
  sizes: [] as { rows: number; cols: number }[],
  calls: [] as string[],
  ended: false,
  down: false,
  /** How often it is asked before the service is there. */
  slow: 0,
  heard: new Set<() => void>(),
}));

function says(text: string): void {
  const more = new TextEncoder().encode(text);
  const all = new Uint8Array(router.text.length + more.length);
  all.set(router.text);
  all.set(more, router.text.length);
  router.text = all;
  for (const heard of router.heard) heard();
}

vi.mock('@/lib/ubus', async (importOriginal) => {
  const real = await importOriginal<{ UnreachableError: new (cause: unknown) => Error }>();
  const answer = async (
    object: string,
    method: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<unknown> => {
    router.calls.push(`${object} ${method}`);
    if (method === 'open' || method === 'size') router.sizes.push({ rows: Number(params['rows']), cols: Number(params['cols']) });
    if (method === 'open') return { id: 'one', from: '0', end: String(router.text.length) };
    if (method === 'write') {
      const text = new TextDecoder().decode(fromBase64(String(params['data'])));
      router.typed += text;
      says(text.replaceAll('\r', '\r\n'));
      return { ok: true };
    }
    if (method === 'start') return { ok: true, ready: --router.slow < 0 };
    if (method !== 'read') return { ok: true };
    const from = Number(params['from']);
    while (from >= router.text.length && !router.ended && !router.down && signal?.aborted !== true)
      await new Promise<void>((heard) => {
        router.heard.add(heard);
        signal?.addEventListener('abort', () => {
          heard();
        });
      });
    if (router.down) throw new real.UnreachableError('off');
    return { data: toBase64(router.text.subarray(from)), at: String(router.text.length), ended: router.ended };
  };
  return {
    ...real,
    call: (object: string, method: string, params: Record<string, unknown>, _: unknown, options?: { signal?: AbortSignal }) =>
      answer(object, method, params, options?.signal),
    exec: (object: string, method: string, params: Record<string, unknown> = {}) => answer(object, method, params),
  };
});

const PROMPT = '\x1b[1;31mroot@Milk\x1b[0m:\x1b[1;36m~\x1b[0m# ';

beforeEach(async () => {
  Object.assign(router, { text: new Uint8Array(), typed: '', sizes: [], calls: [], ended: false, down: false, slow: 0 });
  router.heard.clear();
  await page.viewport(1280, 800);
});
afterEach(async () => {
  await cleanup();
});

const rows = (): string => document.querySelector('.xterm-rows')?.textContent ?? '';
const shows = async (text: string): Promise<void> => {
  await expect.poll(rows, { timeout: 5000 }).toContain(text);
};

test('it shows the shell in Monokai colours, and what is typed goes to it', async () => {
  await render(<TerminalPage />);
  says(`Welcome 🥛 mælk\r\n${PROMPT}`);
  await shows('Welcome');
  const name = [...document.querySelectorAll<HTMLElement>('.xterm-rows span')].find((s) => s.textContent.includes('root@Milk'));
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(terminalColors.pink.slice(i, i + 2), 16));
  expect(name === undefined ? '' : getComputedStyle(name).color).toBe(`rgb(${String(r)}, ${String(g)}, ${String(b)})`);
  await userEvent.keyboard('echo æ{Enter}');
  await expect.poll(() => router.typed).toBe('echo æ\r');
  await userEvent.keyboard('{Control>}c{/Control}');
  await expect.poll(() => router.typed).toBe('echo æ\r\x03');
  // the keys that also mean something to a page
  await userEvent.keyboard('{Tab}{Escape}');
  await expect.poll(() => router.typed).toBe('echo æ\r\x03\t\x1b');
});

test('it asks for a shell only when the service is there', async () => {
  router.slow = 3;
  await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  expect(router.calls.slice(0, 5)).toEqual([
    ...Array.from({ length: 4 }, () => 'milkflint.terminal start'),
    'milkflint.terminal.shell open',
  ]);
});

test('the wheel scrolls it softly, and one click goes back to the newest line', async () => {
  await render(<TerminalPage />);
  says(Array.from({ length: 200 }, (_, i) => `line ${String(i)}\r\n`).join(''));
  await shows('line 199');
  const screen = document.querySelector<HTMLElement>('.xterm-screen');
  if (screen === null) throw new Error('no screen');
  const back = page.getByRole('button', { name: 'To the newest line' });
  expect(getComputedStyle(back.element()).opacity).toBe('0');
  const top = (): number => {
    const first = document.querySelector('.xterm-rows > div');
    const shift =
      new DOMMatrix(getComputedStyle(screen).transform).f /
      (screen.clientHeight / document.querySelectorAll('.xterm-rows > div').length);
    return Number(/\d+/.exec(first?.textContent ?? '')?.[0]) - shift;
  };
  // the place of the text in every picture, in lines
  const seen: number[] = [];
  let looking = true;
  const look = (): void => {
    seen.push(top());
    if (looking) requestAnimationFrame(look);
  };
  look();
  const start = top();
  await userEvent.wheel(screen, { delta: { y: -600 } });
  await new Promise((done) => setTimeout(done, 700));
  looking = false;
  const end = top();
  expect(start - end).toBeGreaterThan(20);
  expect(Number.isInteger(end)).toBe(true);
  const steps = seen.slice(1).map((y, i) => (seen[i] ?? y) - y);
  // one way only, in many small steps, also less than a line
  expect(Math.min(...steps)).toBeGreaterThan(-0.05);
  expect(steps.filter((d) => d > 0.01).length).toBeGreaterThan(8);
  expect(seen.some((y) => Math.abs(y - Math.round(y)) > 0.1)).toBe(true);
  expect(rows()).not.toContain('line 199');
  await expect.poll(() => getComputedStyle(back.element()).opacity).toBe('1');
  await back.click();
  await shows('line 199');
});

test('Ctrl+C copies what is selected, and does not stop the program', async () => {
  await render(<TerminalPage />);
  says('milk-for-the-clipboard\r\n');
  await shows('milk-for-the-clipboard');
  const copied: string[] = [];
  const listen = (): void => {
    copied.push(document.getSelection()?.toString() ?? '');
    const field = document.activeElement;
    if (field instanceof HTMLTextAreaElement) copied.push(field.value);
  };
  document.addEventListener('copy', listen);
  const write =
    'clipboard' in navigator
      ? vi.spyOn(navigator.clipboard, 'writeText').mockImplementation((t) => (copied.push(t), Promise.resolve()))
      : undefined;
  const row = document.querySelector('.xterm-screen');
  if (row === null) throw new Error('no row');
  await userEvent.dblClick(row, { position: { x: 30, y: 8 } });
  await expect.element(page.getByRole('button', { name: /^Copy/ })).toBeEnabled();
  await userEvent.keyboard('{Control>}c{/Control}');
  expect(copied.join()).toContain('milk');
  expect(router.typed).toBe('');
  await expect.element(page.getByRole('button', { name: /^Copy/ })).toBeDisabled();
  await userEvent.keyboard('{Control>}c{/Control}');
  await expect.poll(() => router.typed).toBe('\x03');
  document.removeEventListener('copy', listen);
  write?.mockRestore();
});

test('a paste arrives whole and in order, also without the clipboard', async () => {
  await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  const long = Array.from({ length: 3000 }, (_, i) => `line ${String(i)} mælk`).join('\n');
  const data = new DataTransfer();
  data.setData('text/plain', long);
  document
    .querySelector('.xterm-helper-textarea')
    ?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  await expect.poll(() => router.typed.length).toBe(long.length);
  expect(router.typed).toBe(long.replaceAll('\n', '\r'));

  router.typed = '';
  const secure = vi.spyOn(window, 'isSecureContext', 'get').mockReturnValue(false);
  await page.getByRole('button', { name: /^Paste/ }).click();
  await page.getByLabelText('Text for the terminal').fill('from the field');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect.poll(() => router.typed).toBe('from the field');
  secure.mockRestore();
});

test('it fills the page and goes back: same shell, new size, and Esc stays in the terminal', async () => {
  await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  const before = router.sizes.at(-1);
  await page.getByRole('button', { name: 'Fill the page' }).click();
  await expect.element(page.getByRole('dialog', { name: 'Live terminal, full page' })).toBeInTheDocument();
  await expect.poll(() => router.sizes.at(-1)?.rows ?? 0).toBeGreaterThan(before?.rows ?? 0);
  await userEvent.keyboard('ls{Escape}');
  await expect.poll(() => router.typed).toBe('ls\x1b');
  expect(page.getByRole('dialog').elements()).toHaveLength(1);
  await page.getByRole('button', { name: 'Back to the page' }).click();
  await expect.poll(() => page.getByRole('dialog').elements().length).toBe(0);
  await expect.poll(() => router.sizes.at(-1)).toEqual(before);
  await userEvent.keyboard('x');
  await expect.poll(() => router.typed).toBe('ls\x1bx');
  expect(router.calls.filter((c) => c.endsWith(' open'))).toHaveLength(1);
});

test('a page that comes back shows the old text, and does not answer its old questions', async () => {
  // a program asked where the cursor is
  says(`before\r\n\x1b[6n${PROMPT}`);
  await render(<TerminalPage />);
  await shows('before');
  await new Promise((done) => setTimeout(done, 200));
  expect(router.typed).toBe('');
  says('\x1b[6n');
  await expect.poll(() => router.typed).toMatch(/^.\[\d+;\d+R$/);
});

test('it says that the router is gone, goes on when it is back, and opens a new shell after exit', async () => {
  await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  router.down = true;
  says('');
  await expect.element(page.getByRole('status')).toHaveTextContent('No answer from the router');
  router.down = false;
  says('back again');
  await shows('back again');
  await expect.element(page.getByRole('status')).toHaveTextContent('Connected');
  router.ended = true;
  says('\r\nbye');
  await shows('bye');
  await expect.element(page.getByText('This shell is closed.')).toBeVisible();
  router.ended = false;
  router.text = new Uint8Array();
  await page.getByRole('button', { name: 'Open a new shell' }).click();
  says('a new one');
  await shows('a new one');
  await expect.element(page.getByRole('status')).toHaveTextContent('Connected');
});

test('leaving the page keeps the shell', async () => {
  await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  await cleanup();
  expect(router.calls.some((c) => c.endsWith(' close'))).toBe(false);
});

test('a font of this computer can be chosen, it stays, and icons come from a Nerd Font', async () => {
  localStorage.removeItem('milkflint.terminal.font');
  const fontOf = (): string => getComputedStyle(document.querySelector('.xterm-rows') ?? document.body).fontFamily;
  const screen = await render(<TerminalPage />);
  says(PROMPT);
  await shows('root@Milk');
  const usual = fontOf();
  expect(usual).toContain('Symbols Nerd Font Mono');
  expect(usual.endsWith('monospace')).toBe(true);

  await screen.getByRole('button', { name: 'Font', exact: true }).click();
  // a name with a quote cannot break out of the list
  await screen.getByLabelText('Font of this computer').fill('My "Own; Font');
  await screen.getByRole('button', { name: 'Use this font' }).click();
  await expect.poll(fontOf).toBe(`"My Own Font", ${usual}`);
  expect(router.typed).toBe('');
  await cleanup();

  const again = await render(<TerminalPage />);
  await shows('root@Milk');
  expect(fontOf()).toBe(`"My Own Font", ${usual}`);
  await again.getByRole('button', { name: 'Font', exact: true }).click();
  await again.getByLabelText('Font of this computer').fill('');
  await again.getByRole('button', { name: 'Use this font' }).click();
  await expect.poll(fontOf).toBe(usual);
  expect(localStorage.getItem('milkflint.terminal.font')).toBeNull();
});
