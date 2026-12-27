// Reads a country or network database in MaxMind's format (.mmdb), as DB-IP and MaxMind give them:
// https://maxmind.github.io/MaxMind-DB/. A tree of nodes leads from the bits of an address to its
// record. Only the few bytes on the way are read, never the whole file.
'use strict';

import { open } from 'fs';

const MARKER = '\xab\xcd\xefMaxMind.com';
const TAIL = 131072;
const MAX_DEPTH = 8;

function bytes(db, at, n) {
	if (n == 0)
		return '';
	const s = db.file.seek(at) ? db.file.read(n) : null;
	if (length(s) != n)
		die('the database ends too soon');
	return s;
}

function number(s) {
	let n = 0;
	for (let i = 0; i < length(s); i++)
		n = n * 256 + ord(s, i);
	return n;
}

// the value at `at`, and where the next one starts: [ value, next ]
function decode(db, at, depth) {
	if (depth > MAX_DEPTH)
		die('the database goes round in circles');
	const head = ord(bytes(db, at++, 1));
	let kind = head >> 5;
	if (kind == 1) {
		const long = ((head >> 3) & 3) + 1;
		const low = number(bytes(db, at, long));
		const to = (long == 4) ? low : ((head & 7) << (8 * long)) + low + [ 0, 2048, 526336 ][long - 1];
		return [ decode(db, db.data + to, depth + 1)[0], at + long ];
	}
	if (kind == 0)
		kind = 7 + ord(bytes(db, at++, 1));
	let size = head & 31;
	if (size > 28) {
		const more = size - 28;
		size = [ 29, 285, 65821 ][more - 1] + number(bytes(db, at, more));
		at += more;
	}
	if (kind == 7 || kind == 11) {
		const out = (kind == 7) ? {} : [];
		for (let i = 0; i < size; i++) {
			const first = decode(db, at, depth + 1);
			at = first[1];
			if (kind == 11) {
				push(out, first[0]);
				continue;
			}
			const second = decode(db, at, depth + 1);
			out[first[0]] = second[0];
			at = second[1];
		}
		return [ out, at ];
	}
	// true and false have no bytes of their own
	if (kind == 14)
		return [ size != 0, at ];
	const raw = bytes(db, at, size);
	return [ (kind == 5 || kind == 6 || kind == 9) ? number(raw) : (kind == 2) ? raw : null, at + size ];
}

// one half of a node: the next node, or a record
function branch(db, node, right) {
	const s = bytes(db, node * db.node_bytes, db.node_bytes);
	const half = db.node_bytes >> 1;
	if (db.node_bytes != 7)
		return number(substr(s, right ? half : 0, half));
	const top = ord(s, 3);
	return ((right ? top & 15 : top >> 4) << 24) + number(substr(s, right ? 4 : 0, 3));
}

// null when it is not such a database, or only a part of one
export function open_db(path) {
	const file = open(path, 'r');
	if (!file)
		return null;
	try {
		file.seek(0, 2);
		const size = file.tell();
		const from = max(0, size - TAIL);
		const db = { file, data: 0 };
		const at = rindex(bytes(db, from, size - from), MARKER);
		if (at < 0)
			die('no marker');
		const meta = decode(db, from + at + length(MARKER), 0)[0];
		db.nodes = meta.node_count;
		db.node_bytes = meta.record_size / 4;
		if (!(db.node_bytes in [ 6, 7, 8 ]) || type(db.nodes) != 'int' || db.nodes * db.node_bytes >= size)
			die('an unknown kind');
		db.records = db.nodes * db.node_bytes;
		db.data = db.records + 16;
		// the addresses of IPv4 are at the end of 96 zeros in a tree of IPv6
		db.six = meta.ip_version == 6;
		db.four = 0;
		for (let i = 0; db.six && i < 96 && db.four < db.nodes; i++)
			db.four = branch(db, db.four, false);
		return db;
	}
	catch (e) {
		file.close();
		return null;
	}
};

export function close_db(db) {
	db?.file?.close();
};

// the record of an address, or null
export function lookup(db, ip) {
	const address = iptoarr(ip);
	if (!db || !address || (length(address) == 16 && !db.six))
		return null;
	try {
		let node = (length(address) == 4) ? db.four : 0;
		for (let byte in address)
			for (let bit = 7; bit >= 0 && node < db.nodes; bit--)
				node = branch(db, node, (byte >> bit) & 1);
		return (node > db.nodes) ? decode(db, db.records + node - db.nodes, 0)[0] : null;
	}
	catch (e) {
		return null;
	}
};
