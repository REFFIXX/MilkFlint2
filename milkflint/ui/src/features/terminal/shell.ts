// The shell on the router (bin/terminal): what it writes comes back in long questions, and what
// is typed goes out in order. The page can be left, and the shell goes on until you sign out.
import { z } from 'zod';
import { call, exec, SessionExpiredError, UbusError, UbusStatus, UnreachableError } from '@/lib/ubus';

export type ShellState = 'opening' | 'open' | 'lost' | 'ended';

export interface ShellListener {
  /** Resolves when it is on the screen. `again`: it was there before, for a page that comes back. */
  output: (bytes: Uint8Array, again: boolean) => Promise<void>;
  state: (state: ShellState, why?: string) => void;
}

export interface Size {
  rows: number;
  cols: number;
}

const started = z.object({ ready: z.boolean().default(true) });
const opened = z.object({ id: z.string(), from: z.string(), end: z.string() });
const output = z.object({ data: z.string(), at: z.string(), ended: z.boolean() });
const refused = z.object({ error: z.string() });
const taken = z.union([refused, z.looseObject({})]);

/** One question may have 64 KB. */
const PIECE = 12_000;
const TRY_AGAIN_MS = 1500;

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

export function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export class Shell {
  readonly #listener: ShellListener;
  readonly #left = new AbortController();
  #id: string | undefined;
  #typed: Uint8Array[] = [];
  #sending = false;
  #size: Size;

  constructor(size: Size, listener: ShellListener) {
    this.#size = size;
    this.#listener = listener;
    void this.#run();
  }

  /** The page is gone. The shell stays on the router. */
  leave(): void {
    this.#left.abort();
  }

  /** Ends the shell and what runs in it. */
  async close(): Promise<void> {
    const id = this.#id;
    this.leave();
    if (id !== undefined) await exec('milkflint.terminal.shell', 'close', { id }).catch(() => undefined);
  }

  type(text: string): void {
    const bytes = new TextEncoder().encode(text);
    for (let i = 0; i < bytes.length; i += PIECE) this.#typed.push(bytes.subarray(i, i + PIECE));
    void this.#send();
  }

  resize(size: Size): void {
    if (size.rows === this.#size.rows && size.cols === this.#size.cols) return;
    this.#size = size;
    if (this.#id !== undefined) void exec('milkflint.terminal.shell', 'size', { id: this.#id, ...size }).catch(() => undefined);
  }

  #gone(): boolean {
    return this.#left.signal.aborted;
  }

  /** One at a time: two requests can overtake each other, and so would the letters. */
  async #send(): Promise<void> {
    if (this.#sending || this.#id === undefined) return;
    this.#sending = true;
    try {
      for (let next = this.#next(); next !== undefined && !this.#gone(); next = this.#next()) {
        await call('milkflint.terminal.shell', 'write', { id: this.#id, data: toBase64(next) }, taken);
      }
    } catch {
      // the reader notices too, and says so. What was typed is not sent again: it can have arrived.
      this.#typed = [];
    } finally {
      this.#sending = false;
    }
  }

  /** All that was typed while the last request was on its way, up to one piece. */
  #next(): Uint8Array | undefined {
    const first = this.#typed.shift();
    if (first === undefined) return undefined;
    const parts = [first];
    let length = first.length;
    for (let more = this.#typed[0]; more !== undefined && length + more.length <= PIECE; more = this.#typed[0]) {
      parts.push(more);
      length += more.length;
      this.#typed.shift();
    }
    const all = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
      all.set(part, at);
      at += part.length;
    }
    return all;
  }

  async #open(): Promise<z.output<typeof opened>> {
    // it takes a moment to start, and asking for a shell before that is an error
    for (let i = 0; i < 40 && !this.#gone(); i++) {
      if ((await call('milkflint.terminal', 'start', {}, started)).ready) break;
      await wait(100);
    }
    for (let i = 0; ; i++) {
      const size = this.#size;
      try {
        const answer = await call('milkflint.terminal.shell', 'open', { ...size }, z.union([opened, refused]));
        if ('error' in answer) throw new Error(answer.error);
        this.#id = answer.id;
        // the window changed while it opened
        if (size !== this.#size)
          void exec('milkflint.terminal.shell', 'size', { id: answer.id, ...this.#size }).catch(() => undefined);
        return answer;
      } catch (err) {
        // it just ended, because nobody used it, or it is a slow router
        if (!(err instanceof UbusError && err.code === UbusStatus.notFound) || i > 40 || this.#gone()) throw err;
        await wait(100);
      }
    }
  }

  async #run(): Promise<void> {
    this.#listener.state('opening');
    try {
      const { id, from, end } = await this.#open();
      if (this.#gone()) return;
      this.#listener.state('open');
      let at = from;
      let lost = false;
      void this.#send();
      while (!this.#gone()) {
        try {
          const answer = await call('milkflint.terminal.shell', 'read', { id, from: at }, z.union([output, refused]), {
            signal: this.#left.signal,
          });
          if (this.#gone()) return;
          if (lost) this.#listener.state('open');
          lost = false;
          if ('error' in answer) {
            this.#listener.state('ended');
            return;
          }
          const again = Number(at) < Number(end);
          at = answer.at;
          // the next question waits until this is drawn: a flood cannot fill the browser
          if (answer.data !== '') await this.#listener.output(fromBase64(answer.data), again);
          if (answer.ended) {
            this.#listener.state('ended');
            return;
          }
        } catch (err) {
          if (this.#gone()) return;
          if (!(err instanceof UnreachableError)) throw err;
          if (!lost) this.#listener.state('lost');
          lost = true;
          await wait(TRY_AGAIN_MS);
        }
      }
    } catch (err) {
      // the app shows the sign-in page by itself
      if (this.#gone() || err instanceof SessionExpiredError) return;
      const service = err instanceof UbusError && err.code === UbusStatus.notFound;
      this.#listener.state(
        'ended',
        service ? 'The terminal of the router stopped.' : err instanceof Error ? err.message : undefined,
      );
    }
  }
}
