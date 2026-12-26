// Runs in OpenWrt, from run-plugins.sh, after plugins.sh: every method of every plugin,
// also those that write, gets input that nobody should send. No text may become a command
// or a file somewhere else, no method may throw, and rpcd has to live. The container has
// no network and is thrown away, so a method that gets through may do what it wants.
import { access, unlink } from 'fs';
import { connect, error } from 'ubus';

const MARK = '/tmp/ran-a-command';
const TEXTS = [
	`x'; touch ${MARK}; '`,
	`x"; touch ${MARK}; "`,
	`$(touch ${MARK})`,
	'`touch ' + MARK + '`',
	`; touch ${MARK} #`,
	`x\ntouch ${MARK}\n`,
	`| touch ${MARK}`,
	`../../../..${MARK}`,
	`--output=${MARK}`,
	'',
	'\u0000',
	'ø🥛"\\',
	join('', map(split(sprintf('%2000s', ''), ''), () => 'long')),
];
// they end the container or its rpcd, which says nothing about the input
const SKIP = { 'milkflint.maintenance': [ 'reboot', 'reset', 'poweroff' ] };

function bad(type, text, n) {
	// the types of libubox's blobmsg
	switch (type) {
	case 4: case 5: case 6: case 8: return [ -1, 0, 2147483647 ][n % 3];
	case 7: return n % 2 == 0;
	case 1: return [ [ text ], [ null ], [ {} ], [ [] ], [ { name: text, id: text, mac: text, path: text } ], [] ][n % 6];
	case 2: return [ { name: text, id: text }, {}, { [text]: text }, { a: null, b: [ text ] } ][n % 4];
	}
	return text;
}

let conn = connect(null, 20);
const objects = filter(sort(map(conn.list(), (n) => n)), (n) => substr(n, 0, 9) == 'milkflint');
let calls = 0, methods = 0;
const wrong = {};

function look(object, method, args) {
	calls++;
	conn.call(object, method, args);
	const why = error();
	if (why != null && index(why, 'Unknown error') >= 0)
		wrong[`${object} ${method} threw`] ??= args;
	if (access(MARK)) {
		wrong[`${object} ${method} RAN A COMMAND`] ??= args;
		unlink(MARK);
	}
	if (why != null && match(why, /Connection failed|No such object|Object not found|Not found/) && !length(conn.list(object) ?? [])) {
		wrong[`${object} ${method} ended rpcd`] ??= args;
		return false;
	}
	return true;
}

unlink(MARK);
let alive = true;
for (let object in objects) {
	const about = conn.list(object)?.[0] ?? {};
	for (let method, args in about) {
		if (index(SKIP[object] ?? [], method) >= 0 || !alive) continue;
		delete args.ubus_rpc_session;
		methods++;
		if (ARGV[0] == 'list') { printf('%s %s %J\n', object, method, args); continue; }
		if (!length(args)) continue;
		for (let n, text in TEXTS) {
			const all = {};
			for (let name, type in args) all[name] = bad(type, text, n);
			alive = alive && look(object, method, all);
			// one at a time too: the first bad one hides the others
			if (length(args) > 1)
				for (let name, type in args)
					alive = alive && look(object, method, { [name]: bad(type, text, n) });
		}
	}
}
for (let what, args in wrong) printf('not ok - %s with %s\n', what, substr(sprintf('%J', args), 0, 200));
if (methods < 150) { printf('not ok - only %d methods\n', methods); exit(1); }
if (length(wrong)) exit(1);
printf('ok - %d methods, %d calls with bad input\n', methods, calls);
