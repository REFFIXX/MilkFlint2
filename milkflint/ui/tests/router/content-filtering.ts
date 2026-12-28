// Content Filtering, "Block encrypted DNS bypass": what still gets out on port 853 after a person
// saves, with the servers that they allow by name and by address (issue 139).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_GLOBAL_CONFIG,
  type GlobalFilterConfig,
  globalConfigChanges,
  parseGlobalConfig,
} from '@/features/content-filtering/model';
import { getConfig } from '@/lib/api/uci';
import { startRouter, until } from './router.ts';

const NAMED = '198.51.100.53';
const MOVED = '198.51.100.54';
const BY_ADDRESS = '198.51.100.55';
const OTHER = '198.51.100.56';
const SERVERS = [NAMED, MOVED, BY_ADDRESS, OTHER];

const router = await startRouter();
// Four servers on the internet. The name dns.example.org is in the router's own DNS.
const internet = `
  mkdir -p /tmp/dot; echo open >/tmp/dot/index.html
  for ip in ${SERVERS.join(' ')}; do
    ip -n internet addr add $ip/32 dev lo
    ip netns exec internet uhttpd -h /tmp/dot -p $ip:853 -p $ip:80
  done
`;
// In place of AdGuard Home a dnsmasq on its port, which only says that it is alive. It is turned on,
// so OpenWrt starts the monitor that loads the rules.
router.sh(`
  cat >/etc/init.d/adguardhome <<'X'
#!/bin/sh /etc/rc.common
START=95
USE_PROCD=1
start_service() {
	procd_open_instance
	procd_set_param command /usr/bin/AdGuardHome -k -C /dev/null -p 3053 --no-resolv --no-hosts --address=/healthcheck.adguardhome.test/127.0.0.1
	procd_close_instance
}
X
  ln -s /usr/sbin/dnsmasq /usr/bin/AdGuardHome
  chmod +x /etc/init.d/adguardhome
  touch /etc/config/adguardhome
  uci set adguardhome.config=adguardhome; uci set adguardhome.config.enabled=1; uci commit adguardhome
  /etc/init.d/adguardhome enable; /etc/init.d/adguardhome start
  /etc/init.d/milkflint-adguardhome enable; /etc/init.d/milkflint-adguardhome start
`);
const resolvesTo = (ip: string | undefined): string =>
  router.sh(`
    uci -q delete dhcp.dot; ${ip === undefined ? '' : `uci set dhcp.dot=domain; uci set dhcp.dot.name=dns.example.org; uci set dhcp.dot.ip=${ip};`}
    uci commit dhcp; /etc/init.d/dnsmasq restart 2>/dev/null; true`);
resolvesTo(NAMED);
router.sh(internet);

const opens = (address: string, port = 853): boolean =>
  router
    .sh(`ip netns exec phone uclient-fetch -q -T 2 -O - http://${address}:${String(port)}/ 2>/dev/null || true`)
    .includes('open');

async function save(change: Partial<GlobalFilterConfig>): Promise<void> {
  const saved = await getConfig('milkflint');
  await router.save(globalConfigChanges({ ...DEFAULT_GLOBAL_CONFIG, ...parseGlobalConfig(saved), ...change }, saved));
}

test('a new router blocks no encrypted DNS', () => {
  for (const ip of SERVERS) assert.ok(opens(ip), ip);
});

/** Waits until port 853 is open to these servers only. The web of each shows that the network is up. */
async function onlyOpen(...allowed: readonly string[]): Promise<void> {
  await until(
    `port 853 is open to ${allowed.length === 0 ? 'nobody' : allowed.join(' and ')}`,
    () => SERVERS.every((ip) => opens(ip, 80)) && SERVERS.every((ip) => opens(ip) === allowed.includes(ip)),
    45,
  );
}

test('the switch blocks port 853 to everyone, and nothing else', async () => {
  await save({ enabled: true, blockDot: true });
  await onlyOpen();
});

test('an allowed server opens by its name and by its address, and the others stay closed', async () => {
  await save({ allowDns: ['dns.example.org', BY_ADDRESS] });
  await onlyOpen(NAMED, BY_ADDRESS);
});

test('without an answer the last address stays, and a new one is found', async () => {
  resolvesTo(undefined);
  router.sh('/usr/libexec/milkflint/dns-allowed');
  await onlyOpen(NAMED, BY_ADDRESS);
  resolvesTo(MOVED);
  router.sh('/usr/libexec/milkflint/dns-allowed');
  // the one from before stays for an hour: a name can have more addresses than it gives at a time
  await onlyOpen(NAMED, MOVED, BY_ADDRESS);
});

test('after a power cut it is the same', async () => {
  await router.restart();
  router.sh(internet);
  await onlyOpen(MOVED, BY_ADDRESS);
});

test('taken off the list, a server is closed again, and the switch opens all', async () => {
  await save({ allowDns: [] });
  await onlyOpen();
  await save({ blockDot: false });
  await onlyOpen(...SERVERS);
});
