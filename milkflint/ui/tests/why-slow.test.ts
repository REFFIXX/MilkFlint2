import assert from 'node:assert/strict';
import { test } from 'node:test';
import { responsiveness } from '@/features/dashboard/model';
import type { ProbeSummary } from '@/features/network-quality/score';
import { type Check, diagnose, type Measured, type SlowDevice } from '@/features/why-slow/model';

const NOW = 100_000;
/** An hour of pings, one each 10 s; the last five minutes can differ, and lose every n-th. */
const line = (hour: number, recent = hour, loseEach = 0): ReturnType<typeof responsiveness> =>
  responsiveness(
    Array.from({ length: 360 }, (_, i) => {
      const last = i >= 330;
      return {
        t: NOW - 3595 + i * 10,
        gateway: 1,
        dns: 10,
        internet: last && loseEach > 0 && i % loseEach === 0 ? null : last ? recent : hour,
      };
    }),
    NOW,
  );
const dns = (typical: number | undefined, loss = 0, answered = 30): ProbeSummary => ({
  current: typical ?? null,
  typical,
  worst: typical,
  peak: typical,
  loss,
  answered,
});
const good: Measured = {
  ap: false,
  wanUp: true,
  measures: true,
  line: line(12),
  dns: dns(14),
  down: 200_000,
  up: 50_000,
  queues: [],
  busiest: undefined,
  wanPort: { mbit: 2500, maxMbit: 10_000, half: false },
  cores: [0.1, 0.2, 0.1, 0.2],
  device: undefined,
};
const phone = (signal: number, mbit: number, more: Partial<SlowDevice> = {}): SlowDevice => ({
  name: 'Phone',
  wifi: { band: '5 GHz', signal, snr: signal + 95, toDevice: mbit * 1e6 },
  limitDown: '',
  limitUp: '',
  ...more,
});
const answer = (m: Partial<Measured>): Check | undefined => diagnose({ ...good, ...m }).answer;

test('nothing is wrong: no answer, and nobody is blamed', () => {
  const d = diagnose({ ...good, device: phone(-50, 1200) });
  assert.equal(d.answer, undefined);
  assert.equal(d.measuring, false);
  assert.deepEqual(new Set(d.checks.map((c) => c.state)), new Set(['ok']));
});

test('Network Quality off is said, and not waited for', () => {
  const off = diagnose({ ...good, measures: false, line: undefined, dns: undefined });
  assert.equal(off.measuring, false);
  assert.equal(off.blind?.go?.page, 'network-quality');
  assert.equal(off.answer, undefined);
});

test('before the router answers, nobody says that Network Quality is off', () => {
  const early = diagnose({ ...good, measures: undefined, line: undefined, dns: undefined });
  assert.equal(early.measuring, true);
  assert.ok(early.checks.every((c) => !c.text.includes('is off')));
});

test('no internet comes before everything else', () => {
  const all = { device: phone(-88, 6), dns: dns(undefined, 1, 0), cores: [1, 1, 1, 1] };
  assert.equal(answer({ ...all, wanUp: false, line: undefined })?.go?.page, 'internet');
  assert.match(answer({ ...all, line: line(12, 12, 1) })?.text ?? '', /Nothing on the internet has answered/);
});

test('a line under another name that works is not called down', () => {
  assert.equal(answer({ wanUp: false }), undefined);
});

test('the line loses data', () => {
  // one answer left of thirty is a bad line, and not one that was hardly measured
  assert.match(
    answer({ line: { ...line(12), recent: { ...dns(12, 29 / 30, 1), current: null } } })?.text ?? '',
    /loses data: 97%/,
  );
  assert.match(answer({ line: line(12, 12, 5) })?.text ?? '', /loses data: 2\d%/);
});

test('slow answers: a full line is ours, a quiet line is the provider’s', () => {
  const quiet = answer({ line: line(12, 90) });
  assert.equal(quiet?.id, 'internet');
  assert.match(quiet.advice ?? '', /outside your home/);
  const full = answer({ line: line(12, 90), down: 95e6, busiest: { name: 'Xbox', rate: 90e6 } });
  assert.equal(full?.id, 'busy');
  assert.match(full.text, /fills the download .*Xbox uses the most Wi-Fi/);
  assert.equal(full.go?.page, 'sqm');
  assert.match(answer({ line: line(12, 90), up: 20e6 })?.text ?? '', /fills the upload/);
});

test('a busy line that answers as fast as ever is no problem', () => {
  assert.equal(answer({ down: 900e6 }), undefined);
});

test('Smart Queue at its limit', () => {
  const queues = [{ download: true, rate: 95e6, bandwidth: 100e6 }];
  assert.match(answer({ queues, down: 95e6 })?.advice ?? '', /shares it fairly/);
  assert.match(answer({ queues, down: 95e6, line: line(12, 90) })?.advice ?? '', /too high/);
});

test('a bad cable to the modem', () => {
  assert.match(answer({ wanPort: { mbit: 100, maxMbit: 10_000, half: false } })?.text ?? '', /only 100 Mbit\/s/);
  assert.match(answer({ wanPort: { mbit: 1000, maxMbit: 10_000, half: true } })?.text ?? '', /not both at once/);
  assert.equal(answer({ wanPort: { mbit: 100, maxMbit: 100, half: false } }), undefined);
});

test('the Wi-Fi of the device', () => {
  assert.match(answer({ device: phone(-84, 12) })?.text ?? '', /hardly hears/);
  assert.match(answer({ device: phone(-45, 24) })?.text ?? '', /close, but its link is slow/);
  assert.equal(answer({ device: { ...phone(0, 0), wifi: undefined } }), undefined);
  const unknown = diagnose({
    ...good,
    device: { ...phone(0, 0), wifi: { band: undefined, signal: undefined, snr: undefined, toDevice: undefined } },
  });
  assert.equal(unknown.answer, undefined);
  assert.equal(unknown.measuring, true);
});

test('a limit that a person set is the answer, not the Wi-Fi', () => {
  assert.match(answer({ device: phone(-84, 12, { limitDown: '5' }) })?.text ?? '', /speed limit: 5 Mbit\/s down\.$/);
});

test('DNS: slow, losing, silent', () => {
  assert.match(answer({ dns: dns(400) })?.text ?? '', /400 ms/);
  assert.match(answer({ dns: dns(10, 0.4, 18) })?.text ?? '', /40%/);
  assert.match(answer({ dns: dns(undefined, 1, 0) })?.text ?? '', /doesn’t answer/);
});

test('a core is full only when it stays full', () => {
  assert.equal(answer({ cores: [0.1, 0.2, 1, 1] }), undefined);
  assert.equal(answer({ cores: [1, 0.95, 1, 1] })?.id, 'router');
});

test('an access point does not judge the cable and the address of an internet it has not', () => {
  assert.equal(answer({ ap: true, wanUp: false, wanPort: { mbit: 100, maxMbit: 1000, half: true } }), undefined);
  assert.equal(answer({ ap: true, line: line(12, 90), down: 95e6 })?.go, undefined);
});

test('just started, or Network Quality off: it says that it does not know', () => {
  const d = diagnose({
    ...good,
    line: undefined,
    dns: undefined,
    down: undefined,
    up: undefined,
    cores: [],
    wanUp: undefined,
    wanPort: undefined,
  });
  assert.equal(d.answer, undefined);
  assert.equal(d.measuring, true);
  assert.deepEqual(new Set(d.checks.map((c) => c.state)), new Set(['unknown']));
});
