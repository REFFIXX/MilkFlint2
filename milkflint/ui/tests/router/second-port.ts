// The Internet page: a LAN port as a second line. The main line goes silent while its cable stays in, and
// the second provider takes over; its modem's own page opens from the home network all the time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { removeSecondPortChanges, secondPort, secondPortChanges } from '@/features/internet/second-port';
import { ensureMwan3Running } from '@/features/modem/api';
import { getBuiltinPorts } from '@/lib/api/network';
import { getConfig } from '@/lib/api/uci';
import { startRouter, until } from './router.ts';

const router = await startRouter();
// A provider's gateway in LAN 3: it gives an address, has a page of its own, and the same internet behind it.
// Both providers answer the addresses that Multi-WAN pings.
router.sh(`
  echo '{"model":{"id":"test","name":"Test"},"network":{"lan":{"ports":["lan1","lan2","lan3"],"protocol":"static"},"wan":{"device":"wan0","protocol":"dhcp"}}}' >/etc/board.json
  ip netns add second
  ip link add lan3 type veth peer name eth0 netns second
  ip link set lan3 up
  ip -n second link set eth0 up
  ip -n second link set lo up
  ip -n second addr add 192.168.12.1/24 dev eth0
  for net in internet second; do
    for ip in 1.1.1.1 1.0.0.1 8.8.8.8 8.8.4.4 9.9.9.9; do ip -n $net addr add $ip/32 dev lo; done
    ip netns exec $net sysctl -qw net.ipv4.ping_group_range='0 2147483647' || true
  done
  ip -n second addr add 198.51.100.80/32 dev lo
  ip netns exec second uhttpd -h /tmp/internet -x /cgi-bin -p 198.51.100.80:80
  mkdir -p /tmp/modem; echo 'signal of the modem' >/tmp/modem/index.html
  ip netns exec second uhttpd -h /tmp/modem -p 192.168.12.1:80
  ip netns exec second dnsmasq -C /dev/null -p 0 -x /tmp/second.pid -l /tmp/second.leases --dhcp-range=192.168.12.50,192.168.12.90,1h -i eth0
  section=$(uci show network | sed -n "s/^network\\.\\(.*\\)\\.name='br-lan'$/\\1/p")
  uci add_list network.$section.ports=lan3
  uci set network.wan.force_link=0 # as with an automatic address: no cable, no line
  uci commit network
  ubus call network reload
`);
const load = async () => {
  const [network, firewall, mwan3] = await Promise.all([getConfig('network'), getConfig('firewall'), getConfig('mwan3')]);
  return { network, firewall, mwan3 };
};
const modemPage = (): string =>
  router.sh('ip netns exec phone uclient-fetch -q -T 2 -O - http://192.168.12.1/ 2>/dev/null || true').trim();
const status = (line: string): string => router.sh(`cat /var/run/mwan3track/${line}/STATUS 2>/dev/null || true`).trim();
const isSecond = (): boolean => router.addressOf('phone')?.startsWith('192.168.12.') === true;
const isMain = (): boolean => router.addressOf('phone')?.startsWith('203.0.113.') === true;

test('before: the internet is the main one, and the modem in LAN 3 cannot be opened', () => {
  assert.ok(isMain());
  assert.equal(modemPage(), '');
});

test('Use as backup: the main line stays in use, and the modem has its page', async () => {
  const ports = (await getBuiltinPorts()).map((p) => p.device);
  const result = secondPortChanges(await load(), ports, 'lan3');
  assert.ok(result.ok, result.ok ? '' : result.error);
  await router.save(result.changes);
  await ensureMwan3Running();
  await until('both lines are up', () => status('wan') === 'online' && status('wan2') === 'online', 60);
  assert.equal(secondPort((await load()).network), 'lan3');
  assert.ok(isMain(), `the main line is used, not ${String(router.addressOf('phone'))}`);
  await until('the page of the modem opens', () => modemPage() === 'signal of the modem');
});

test('IPv6 still goes out of the main line', () => {
  router.sh(`
    ip -n internet addr add 2001:db8:1::1/64 dev eth0 nodad; ip -n internet addr add 2001:db8:80::80/128 dev eth0 nodad
    ip addr add 2001:db8:1::2/64 dev wan0 nodad; ip -6 route add default via 2001:db8:1::1 dev wan0
  `);
  assert.match(router.sh('ping -6 -c 3 -W 2 2001:db8:80::80 || true'), / [1-3] packets received/);
});

test('nothing on the second line can start a connection to the home network', () => {
  router.sh('mkdir -p /tmp/laptop; echo home >/tmp/laptop/index.html; ip netns exec laptop uhttpd -h /tmp/laptop -p 80');
  const from = (where: string, address: string): string =>
    router.sh(`ip netns exec ${where} uclient-fetch -q -T 2 -O - http://${address}/ 2>/dev/null || true`).trim();
  assert.equal(from('phone', '192.168.1.102'), 'home');
  const address = /inet ([\d.]+)/.exec(router.sh('ip -4 addr show dev lan3'))?.[1] ?? '';
  router.sh(`ip -n second route replace 192.168.1.0/24 via ${address}`);
  assert.equal(from('second', '192.168.1.102'), '');
});

test('the main cable is out: the second line takes over at once, and gives back', async () => {
  router.sh('ip -n internet link set eth0 down');
  try {
    await until('the second line is used', isSecond, 30);
    assert.equal(modemPage(), 'signal of the modem');
  } finally {
    router.sh('ip -n internet link set eth0 up');
  }
  await until('the main line is used again', isMain, 120);
});

test('the main line goes silent with its cable in: the second one takes over, and gives back', async () => {
  router.sh('ip netns exec internet ip addr save dev lo >/tmp/lo; ip -n internet addr flush dev lo scope global');
  // Multi-WAN's own patience for the main line: five rounds, each up to 26 seconds
  await until('the second line is used', isSecond, 170);
  assert.equal(modemPage(), 'signal of the modem');
  router.sh('ip netns exec internet ip addr restore </tmp/lo');
  await until('the main line is used again', isMain, 170);
  assert.equal(modemPage(), 'signal of the modem');
});

test('Back to LAN: only the main line is left', async () => {
  await router.save(removeSecondPortChanges(await load()));
  await until('LAN 3 is a port of the home network', () => router.sh('ls /sys/class/net/br-lan/brif').includes('lan3'));
  await until('the internet works', isMain, 30);
  assert.equal(modemPage(), '');
});
