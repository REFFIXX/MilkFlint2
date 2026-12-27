// The alert for another public address (features/watch/bin/watch.uc):
//   ucode milkflint/router-tests/address.uc      (run-plugins.sh runs it)
'use strict';

import { is_public, moved } from '/usr/libexec/milkflint/watch.uc';

let failed = false;
function check(what, ok) {
	print(ok ? 'ok' : 'not ok', ` - ${what}\n`);
	failed = failed || !ok;
}

for (let ip in [ '8.8.8.8', '100.63.0.1', '100.128.0.1', '172.15.0.1', '172.32.0.1', '192.167.1.1', '223.255.255.1' ])
	check(`${ip} is public`, is_public(ip));
for (let ip in [ '10.0.0.1', '100.64.0.1', '100.127.255.1', '172.16.0.1', '172.31.0.1', '192.168.8.1', '169.254.1.1', '127.0.0.1',
                 '0.0.0.0', '224.0.0.1', '300.1.1.1', '1.2.3', '', null, "8.8.8.8\n1" ])
	check(`${sprintf('%J', ip)} is not`, !is_public(ip));

const line = (name, ip, up, target) => ({ interface: name, up: up ?? true, 'ipv4-address': ip ? [ { address: ip } ] : [],
	route: [ { target: target ?? '0.0.0.0', mask: target ? 24 : 0 } ] });
const known = {};
const told = (...lines) => join(' ', map(moved(known, lines), (m) => `${m.line}:${m.before}>${m.now}`));

check('the first address is no news', told(line('wan', '8.8.4.4')) == '');
check('nor is the same one', told(line('wan', '8.8.4.4')) == '');
check('another one is', told(line('wan', '8.8.8.8')) == 'wan:8.8.4.4>8.8.8.8');
check('an outage is not', told(line('wan', null, false)) == '' && told(line('wan', '8.8.8.8')) == '');
check('an outage that brings another one is', told(line('wan', null, false)) == '' && told(line('wan', '9.9.9.9')) == 'wan:8.8.8.8>9.9.9.9');
check('a second line has its own', told(line('wan', '9.9.9.9'), line('wanb', '1.1.1.1')) == '');
check('a private address is no public one', told(line('wan', '192.168.1.2')) == '' && known.wan == '9.9.9.9');
check('an interface that is no way out does not count', told(line('vpn', '5.5.5.5', true, '5.5.5.0')) == '' && known.vpn == null);
check('no answer from the router', length(moved(known, null)) == 0);
exit(failed ? 1 : 0);
