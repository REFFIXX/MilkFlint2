// Runs in OpenWrt, from run-plugins.sh: the Terminal page's shells, with a real shell. What is
// typed arrives, Ctrl+C stops a program, the size is right, one login cannot see the shell of
// another, and the shell ends with its login.
import { connect } from 'ubus';
import { popen } from 'fs';

const SHELL = 'milkflint.terminal.shell';
const c = connect(null, 40);
let failed = 0;

function ok(name, good, more) {
	printf('%s - terminal: %s%s\n', good ? 'ok' : 'not ok', name, good || more == null ? '' : ` (${substr(`${more}`, -300)})`);
	if (!good) failed = 1;
}
const login = () => c.call('session', 'create', { timeout: 300 }).ubus_rpc_session;
const ask = (sid, method, args) => c.call(SHELL, method, { ...args, ubus_rpc_session: sid });
const out = (command) => trim(popen(command)?.read('all') ?? '');

// as the page does it: it only asks for a shell after "ready"
let ready = false;
for (let i = 0; i < 40 && !ready; i++) {
	ready = c.call('milkflint.terminal', 'start', {})?.ready;
	if (!ready) sleep(100);
}
ok('it starts, and says when it is ready', ready && length(c.list(SHELL) ?? []) == 1);
c.call('milkflint.terminal', 'start', {});
sleep(500);
ok('it starts only once', out('pgrep -f milkflint/[t]erminal | wc -l') == '1');

const me = login();
const one = ask(me, 'open', { rows: 33, cols: 101 });
ok('a shell opens', match(one?.id ?? '', /^[0-9a-f]{32}$/s) != null, sprintf('%J', one));

let at = one.from, seen = '';
function until(what, sid) {
	const end = time() + 10;
	while (time() <= end) {
		const r = ask(sid ?? me, 'read', { id: one.id, from: at });
		if (r?.error || r == null) return false;
		at = r.at;
		seen += b64dec(r.data);
		if (index(seen, what) >= 0) return true;
		if (r.ended) return false;
	}
	return false;
}
const typed = (text) => ask(me, 'write', { id: one.id, data: b64enc(text) });

ok('the welcome text is there', until('W I R E L E S S'), seen);
ok('the prompt has colours', until('\x1b[1;36m'), seen);
typed('echo "sum=$((40 + 2)) $TERM"; stty size\n');
ok('what is typed runs', until('sum=42 xterm-256color'), seen);
ok('the size is right', until('33 101'), seen);
ask(me, 'size', { id: one.id, rows: 20, cols: 77 });
typed('stty size\n');
ok('the size follows the window', until('20 77'), seen);
typed('sleep 60; echo rc=$?\n');
sleep(500);
typed('\x03');
typed('echo after-$((1 + 1))\n');
ok('Ctrl+C stops a program', until('after-2'), seen);
typed('yes | head -n 1; echo end-$((4 + 4))\n');
ok('a pipe that ends early is quiet', until('end-8') && index(seen, 'roken pipe') < 0, seen);
typed('echo mælk-🥛 | cat\n');
ok('every letter comes through', until('\nmælk-🥛'), seen);

// a program that writes without an end: the page still gets the prompt back
seen = '';
typed('yes milkmilkmilk\n');
for (let i = 0; i < 20; i++) at = ask(me, 'read', { id: one.id, from: at }).at;
typed('\x03');
typed('echo quiet-$((2 + 2))\n');
ok('Ctrl+C stops a flood', until('quiet-4'), length(seen));

// a big paste
typed(`cat >/tmp/pasted <<'END'\n${join('', map(split(sprintf('%800s', ''), ''), (x, i) => `line ${i} of the paste\n`))}END\necho pasted-$((3 + 3))\n`);
ok('a big paste arrives', until('pasted-6') && out('wc -l </tmp/pasted') == '800', out('wc -l </tmp/pasted'));

const same = ask(me, 'open', { rows: 24, cols: 80 });
ok('a page that comes back gets the same shell', same.id == one.id && int(same.end) >= int(at), sprintf('%J', same));

const other = login();
ok('another login cannot read it', ask(other, 'read', { id: one.id, from: '0' })?.error != null);
ok('another login cannot type in it', ask(other, 'write', { id: one.id, data: b64enc('touch /tmp/not-mine\n') })?.error != null);
const two = ask(other, 'open', { rows: 24, cols: 80 });
ok('another login has its own shell', two.id != null && two.id != one.id);
ok('no login, no shell', c.call(SHELL, 'open', { rows: 24, cols: 80 })?.error != null);
ask(other, 'close', { id: two.id });
ok('a closed shell is gone', ask(other, 'read', { id: two.id, from: '0' })?.error != null);

const again = ask(other, 'open', { rows: 24, cols: 80 });
ask(other, 'write', { id: again.id, data: b64enc('exit\n') });
let last, from = again.from;
for (let i = 0; i < 20 && !last?.ended; i++) {
	last = ask(other, 'read', { id: again.id, from });
	from = last?.at ?? from;
}
ok('exit ends it, and the page hears it', last?.ended == true, sprintf('%J', last));

// A shell that is closed before it started must not come up in the terminal of the next one.
let alone = 0;
for (let i = 0; i < 30; i++) {
	const early = ask(other, 'open', { rows: 24, cols: 80 });
	if (i % 2) sleep(i % 9);
	ask(other, 'close', { id: early.id });
	const next = ask(other, 'open', { rows: 24, cols: 80 });
	ask(other, 'write', { id: next.id, data: b64enc('exit\n') });
	const end = time() + 4;
	last = null;
	from = next.from;
	// a read waits longer than this test wants to, so it only looks when something came
	while (time() <= end && !last?.ended) {
		sleep(20);
		const now = ask(other, 'open', { rows: 24, cols: 80 });
		if (now.id == next.id) continue;
		last = { ended: true };
		ask(other, 'close', { id: now.id });
	}
	if (last?.ended) alone++;
	else break;
}
ok('a shell never gets the terminal of another one', alone == 30, alone);
// one that goes on in the background after "exit", and one that lets go of the terminal
function busy() {
	const ticks = () => {
		const f = split(out('cat /proc/$(pgrep -f milkflint/[t]erminal)/stat'), ' ');
		return int(f[13]) + int(f[14]);
	};
	const before = ticks();
	sleep(2000);
	return ticks() - before;
}
const third = ask(other, 'open', { rows: 24, cols: 80 });
ask(other, 'write', { id: third.id, data: b64enc('yes milk &\nexit\nexit\n') });
last = null;
from = third.from;
for (let i = 0; i < 100 && !last?.ended; i++) {
	last = ask(other, 'read', { id: third.id, from });
	if (last == null) break;
	from = last.at ?? from;
}
ok('exit ends it with a program in the background', last?.ended == true, last?.at);
let work = busy();
ok('that program does not keep the service busy', work < 50, work);
system('killall yes 2>/dev/null');
const quiet = ask(other, 'open', { rows: 24, cols: 80 });
ask(other, 'write', { id: quiet.id, data: b64enc('exec sleep 77 </dev/null >/dev/null 2>&1\n') });
sleep(1000);
work = busy();
ok('a shell without a terminal does not keep the service busy', work < 50, work);
ask(other, 'close', { id: quiet.id });
system('killall sleep 2>/dev/null');

typed('sleep 4321\n');
sleep(500);
ok('a program runs', length(out('pgrep -f "[s]leep 4321"')) > 0);
c.call('session', 'destroy', { ubus_rpc_session: me });
for (let i = 0; i < 15 && length(out('pgrep -f "[s]leep 4321"')); i++) sleep(1000);
ok('it ends with the login', !length(out('pgrep -f "[s]leep 4321"')));
exit(failed);
