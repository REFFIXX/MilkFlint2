// The allowed DNS servers of Content Filtering (features/content-filtering/bin/content-filter.uc):
//   ucode milkflint/router-tests/dns-allowed.uc      (run-plugins.sh runs it)
'use strict';

import { enforcement_rules, seen_addresses, server_address } from '/usr/libexec/milkflint/content-filter.uc';

let failed = false;
function check(what, ok) {
	print(ok ? 'ok' : 'not ok', ` - ${what}\n`);
	failed = failed || !ok;
}

for (let ip in [ '203.0.113.53', '192.168.8.53', '2001:db8::53', 'fd00::53' ])
	check(`${ip} is a server`, server_address(ip) == ip);
for (let ip in [ '0.0.0.0', '127.0.0.1', '224.0.0.1', '::', '::1', 'ff02::1', '10.0.0.0/8', '1.2.3', '1.2.3.4 }', "1.2.3.4\n}", '', null, 7, [ '1.2.3.4' ], {} ])
	check(`${sprintf('%J', ip)} is not`, server_address(ip) == null);

const seen = seen_addresses({ '192.0.2.1': 1000, '192.0.2.2': 9000 }, [ '192.0.2.3', '0.0.0.0', "x\n" ], 10000);
check('a new address comes in, and one of long ago goes', join(' ', sort(keys(seen))) == '192.0.2.2 192.0.2.3');
check('without an answer all stay', join(' ', keys(seen_addresses({ '192.0.2.1': 1 }, [], 99999))) == '192.0.2.1');
check('an answer that blocks the name is no answer', join(' ', keys(seen_addresses({ '192.0.2.1': 1 }, [ '0.0.0.0', '::' ], 99999))) == '192.0.2.1');
check('the first time', length(seen_addresses(null, null, 1)) == 0);

const cfg = { enabled: true, block_dot: true, enforce_scope: 'all' };
const rules = enforcement_rules(cfg, [], { a: [ '192.0.2.1' ], b: [ '2001:db8::53', '2001:db8::1' ], c: [] });
check('the allowed servers come before the block', index(rules, '@cf_ok_ip ') > 0 && index(rules, '@cf_ok_ip6 ') > 0 && rindex(rules, 'cf_ok_ip6') < index(rules, 'reject'));
check('without servers there is no empty set', index(enforcement_rules(cfg, [], {}), 'cf_ok') < 0 && index(enforcement_rules(cfg, []), 'cf_ok') < 0);
check('with the block off nothing is made', enforcement_rules({ ...cfg, block_dot: false }, [], { a: [ '192.0.2.1' ] }) == '');
exit(failed ? 1 : 0);
