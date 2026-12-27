// The reader of the country list (traffic-flow/bin/geo.uc): a small list made here, in each size of
// node, and lists that are damaged. Run by run-plugins.sh.
'use strict';

import { unlink, writefile } from 'fs';
import { close_db, lookup, open_db } from '/usr/libexec/milkflint/geo.uc';

const PATH = '/tmp/geo-test.mmdb';
let bad = 0;
function check(ok, what) {
	print(ok ? 'ok' : 'not ok', ' - ', what, '\n');
	bad += ok ? 0 : 1;
}

function big(n, len) {
	let s = '';
	for (let i = len - 1; i >= 0; i--)
		s += chr((n >> (8 * i)) & 255);
	return s;
}
const text = (s) => chr(64 + length(s)) + s;
const whole = (n) => chr(192 + 4) + big(n, 4);
const pairs = (n) => chr(224 + n);

// one network, 1.0.0.0/8, in a tree of IPv4 (bits: 0000 0001)
function list(bits, version) {
	const zeros = (version == 6) ? 96 : 0, nodes = zeros + 8;
	let tree = '';
	for (let i = 0; i < nodes; i++) {
		// its record is 0 bytes into the data, which are 16 bytes behind the tree
		const go = (i == nodes - 1) ? nodes + 16 : i + 1;
		const left = (i == nodes - 1) ? nodes : go, right = (i == nodes - 1) ? go : nodes;
		if (bits == 28)
			tree += big(left & 0xffffff, 3) + chr(((left >> 24) << 4) | (right >> 24)) + big(right & 0xffffff, 3);
		else
			tree += big(left, bits / 8) + big(right, bits / 8);
	}
	const names = pairs(1) + text('names') + pairs(1) + text('en') + text('Australia');
	const record = pairs(1) + text('country') + pairs(2) + text('iso_code') + text('AU') + substr(names, 1);
	return tree + big(0, 16) + record + '\xab\xcd\xefMaxMind.com' + pairs(3) +
		text('node_count') + whole(nodes) + text('record_size') + whole(bits) + text('ip_version') + whole(version);
}

for (let bits in [ 24, 28, 32 ])
	for (let version in [ 4, 6 ]) {
		writefile(PATH, list(bits, version));
		const db = open_db(PATH);
		const hit = lookup(db, '1.2.3.4')?.country;
		check(hit?.iso_code == 'AU' && hit?.names?.en == 'Australia', `an address in a list of ${bits} bits, IPv${version}`);
		check(lookup(db, '2.2.3.4') == null && lookup(db, '200.1.1.1') == null, 'an address that is not in it');
		check(lookup(db, 'x') == null && lookup(db, '') == null, 'no address');
		check((lookup(db, '::1.2.3.4') != null) == (version == 6), 'an address of IPv6');
		close_db(db);
	}

const good = list(24, 4);
for (let cut in [ 0, 1, 20, 60, length(good) - 30, length(good) - 3 ]) {
	writefile(PATH, substr(good, 0, cut));
	const db = open_db(PATH);
	check(db == null || lookup(db, '1.2.3.4') == null, `only ${cut} bytes of it`);
	close_db(db);
}
// a pointer to itself must not run for ever
const at = index(good, 'country') - 2;
writefile(PATH, substr(good, 0, at) + '\x20\x00' + substr(good, at + 2));
const db = open_db(PATH);
check(lookup(db, '1.2.3.4') == null, 'a list that goes round in circles');
close_db(db);
check(open_db('/tmp/not-there') == null && lookup(null, '1.2.3.4') == null, 'no list');
unlink(PATH);
exit(bad ? 1 : 0);
