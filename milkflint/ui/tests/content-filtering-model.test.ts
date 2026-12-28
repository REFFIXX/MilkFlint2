import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyPresetToGlobal,
  applyPresetToProfile,
  DEFAULT_GLOBAL_CONFIG,
  defaultProfileConfig,
  describeFilterReason,
  expandCategoryServices,
  formatAllowSchedule,
  globalConfigChanges,
  normalizeDnsServer,
  normalizeDomain,
  parseGlobalConfig,
  parseProfiles,
  profileChanges,
  summarizeContentFilter,
  validateAllowSchedule,
  validateDnsServer,
  validateDomain,
} from '@/features/content-filtering/model';
import { personChanges } from '@/features/device-control/model';
import { parseFirewall } from '@/features/firewall/model';
import type { Section } from '@/lib/api/uci';
import { section } from './uci-fixture.ts';

test('presets configure safety, categories, lists and enforcement as expected', () => {
  const family = applyPresetToGlobal(DEFAULT_GLOBAL_CONFIG, 'family');
  assert.equal(family.enabled, true);
  assert.equal(family.adult, true);
  assert.equal(family.safeSearch, true);
  assert.equal(family.blockDot, true);
  assert.equal(family.blockPrivateRelay, true);
  assert.ok(family.categories.includes('gambling'));
  assert.ok(family.lists.includes('adult'));

  const strict = applyPresetToGlobal(DEFAULT_GLOBAL_CONFIG, 'strict');
  assert.equal(strict.blockDoh, true);
  assert.ok(strict.categories.includes('social'));
  assert.ok(strict.lists.includes('doh_bypass'));

  const off = applyPresetToGlobal(strict, 'off');
  assert.equal(off.enabled, false);
  assert.equal(off.preset, 'off');

  const profStrict = applyPresetToProfile(defaultProfileConfig('devctl_ab12'), 'strict');
  assert.equal(profStrict.enabled, true);
  assert.ok(profStrict.categories.includes('games'));
});

test('normalizeDomain and validateDomain reject malformed input', () => {
  assert.equal(normalizeDomain('HTTPS://TikTok.COM/some/path '), 'tiktok.com');
  assert.equal(validateDomain('example.com'), undefined);
  assert.notEqual(validateDomain('localhost'), undefined);
  assert.notEqual(validateDomain('-bad.com'), undefined);
  assert.notEqual(validateDomain('bad space.com'), undefined);
});

test('an allowed DNS server is a name or an address, in the ways that people write it', () => {
  for (const [typed, clean] of [
    [' TLS://DNS.Example.org:853/ ', 'dns.example.org'],
    ['quic://abc123.dns.nextdns.io', 'abc123.dns.nextdns.io'],
    ['203.0.113.53:853', '203.0.113.53'],
    ['[2001:DB8::53]:853', '2001:db8::53'],
    ['2001:db8::53', '2001:db8::53'],
  ] as const) {
    assert.equal(normalizeDnsServer(typed), clean);
    assert.equal(validateDnsServer(typed), undefined, typed);
  }
  for (const bad of [
    '',
    'dns',
    '1.2.3',
    '1.2.3.400',
    '0.0.0.0',
    '127.0.0.1',
    '224.0.0.1',
    '::1',
    '::',
    'ff02::1',
    '1:2:3',
    'a b.com',
    'a.com;reboot',
    '10.0.0.0/8',
  ])
    assert.notEqual(validateDnsServer(bad), undefined, bad);
});

test('allowed DNS servers are saved and read back, and the last one can go', () => {
  const next = { ...DEFAULT_GLOBAL_CONFIG, enabled: true, blockDot: true, allowDns: ['dns.example.org', '203.0.113.53'] };
  const [added] = globalConfigChanges(next, []);
  assert.ok(added !== undefined && 'values' in added);
  assert.deepEqual(added.values['allow_dns'], ['dns.example.org', '203.0.113.53']);
  const saved = section('contentfilter', 'contentfilter', { enabled: '1', block_dot: '1', allow_dns: next.allowDns });
  assert.deepEqual(parseGlobalConfig([saved]).allowDns, next.allowDns);
  const gone = globalConfigChanges({ ...next, allowDns: [] }, [saved]).find((c) => c.op === 'unset');
  assert.ok(gone !== undefined && 'options' in gone && gone.options.includes('allow_dns'));
});

test('expandCategoryServices deduplicates overlapping categories and services', () => {
  const expanded = expandCategoryServices(['gambling'], ['tiktok', 'betway']);
  assert.ok(expanded.includes('betway'));
  assert.ok(expanded.includes('tiktok'));
  assert.equal(new Set(expanded).size, expanded.length);
});

test('allow schedule validates times and formats summary cleanly', () => {
  assert.equal(validateAllowSchedule({ enabled: true, days: ['Mon', 'Wed'], start: '16:00', stop: '19:00' }), undefined);
  assert.notEqual(validateAllowSchedule({ enabled: true, days: [], start: '16:00', stop: '19:00' }), undefined);
  assert.notEqual(validateAllowSchedule({ enabled: true, days: ['Mon'], start: '19:00', stop: '16:00' }), undefined);
  assert.match(formatAllowSchedule({ enabled: true, days: ['Mon', 'Tue'], start: '16:00', stop: '18:00' }), /16:00–18:00/);
  assert.match(formatAllowSchedule({ enabled: false, days: ['Mon'], start: '16:00', stop: '18:00' }), /all day/);
});

test('UCI config parsing and serialization round-trip', () => {
  const globalNext = applyPresetToGlobal(DEFAULT_GLOBAL_CONFIG, 'family');
  globalNext.blockDomains = ['tiktok.com'];
  globalNext.allowDomains = ['scratch.mit.edu'];
  globalNext.enforceScope = 'profiles';

  const gChanges = globalConfigChanges(globalNext, []);
  const gFirst = gChanges[0];
  assert.equal(gFirst?.op, 'add');
  const gSection: Section = {
    '.type': 'contentfilter',
    '.name': 'contentfilter',
    ...gFirst.values,
  };
  const parsedG = parseGlobalConfig([gSection]);
  assert.equal(parsedG.enabled, true);
  assert.equal(parsedG.preset, 'family');
  assert.equal(parsedG.enforceScope, 'profiles');
  assert.deepEqual(parsedG.blockDomains, ['tiktok.com']);
  assert.deepEqual(parsedG.allowDomains, ['scratch.mit.edu']);

  const profNext = applyPresetToProfile(defaultProfileConfig('devctl_ab12'), 'strict');
  profNext.blockDomains = ['roblox.com'];
  const pChanges = profileChanges(profNext, []);
  const pFirst = pChanges[0];
  assert.equal(pFirst?.op, 'add');
  const pSection: Section = {
    '.type': 'cf_profile',
    '.name': 'cf_devctl_ab12',
    ...pFirst.values,
  };
  const parsedP = parseProfiles([pSection]);
  assert.equal(parsedP.get('devctl_ab12')?.enabled, true);
  assert.deepEqual(parsedP.get('devctl_ab12')?.blockDomains, ['roblox.com']);

  const sum = summarizeContentFilter(parsedG, parsedP);
  assert.equal(sum.activeProfiles, 1);
  assert.ok(sum.enforcementCount >= 2);
});

test('describeFilterReason maps AdGuard reasons cleanly', () => {
  assert.equal(describeFilterReason('FilteredBlockedService').label, 'Blocked app');
  assert.equal(describeFilterReason('FilteredParental').tone, 'destructive');
  assert.equal(describeFilterReason('FilteredSafeBrowsing').label, 'Malware / phishing');
  assert.equal(describeFilterReason('NotFilteredAllowList').label, 'Allowed by override');
});

test('deleting a Device control person also removes any linked cf_<id> content filtering profile', () => {
  const cfg = parseFirewall([
    section('zone', 'z_wan', { name: 'wan', network: ['wan'], input: 'REJECT', output: 'ACCEPT', forward: 'REJECT', masq: '1' }),
  ]);
  const milkflint: Section[] = [
    { '.type': 'person', '.name': 'devctl_ab12', name: 'Kids', device: ['aa:bb:cc:dd:ee:ff'] },
    { '.type': 'cf_profile', '.name': 'cf_devctl_ab12', enabled: '1', preset: 'family' },
  ];
  const changes = personChanges('devctl_ab12', undefined, {
    cfg,
    firewall: [],
    milkflint,
    deviceName: () => undefined,
  });
  assert.ok(changes.some((c) => c.op === 'delete' && c.config === 'milkflint' && c.section === 'devctl_ab12'));
  assert.ok(changes.some((c) => c.op === 'delete' && c.config === 'milkflint' && c.section === 'cf_devctl_ab12'));
});
