#!/usr/bin/ucode
// The shells of the Terminal page. There is no port and no server: the page asks over ubus,
// where uhttpd checks the login of each request. A shell belongs to the login that opened it,
// and ends with that login. The page can be left and opened again, and the shell goes on.
// This ends by itself when there is no shell any more.
'use strict';

import * as fs from 'fs';
import * as io from 'io';
import * as uloop from 'uloop';
import { connect } from 'ubus';

const NAME = 'milkflint.terminal.shell';
/** Output that is kept for a page that comes back. */
const KEEP = 256 * 1024;
/** A page that is this far behind gets time to catch up: the program waits, as in every terminal. */
const AHEAD = 128 * 1024;
const PER_ANSWER = 48 * 1024;
const MAX_INPUT = 1024 * 1024;
const MAX_SHELLS = 8;
/** How long a page waits for output. uhttpd gives up after 60 s, and the page after 30 s. */
const WAIT = 20000;
const LOOK = 10000;
/** One question that sets the size of the window: TIOCSWINSZ. */
const SET_SIZE = 0x5414;

// OpenWrt's own prompt gets colours. A prompt somebody made stays as it is.
const START = `cd "$HOME" 2>/dev/null
case "$SHELL" in */ash|*/sh) ;; *) exec "$SHELL" -l ;; esac
[ -f /etc/profile ] && . /etc/profile
[ -f "$HOME/.profile" ] && . "$HOME/.profile"
case "$PS1" in *'\\u@\\h:\\w\\$ ') PS1="\${PS1%'\\u@\\h:\\w\\$ '}"'\\[\\e[1;31m\\]\\u@\\h\\[\\e[0m\\]:\\[\\e[1;36m\\]\\w\\[\\e[0m\\]\\$ ' ;; esac
export PS1
exec "$SHELL"`;

const shells = {};
let conn;
let empty_since = time();

function random_id() {
	return hexenc(fs.open('/dev/urandom')?.read(16) ?? '');
}

function forget(s) {
	s.reader?.delete();
	s.reader = null;
	// the kernel sends a hangup to the shell and what runs in it
	s.master?.close();
	s.master = null;
	delete shells[s.id];
	if (!length(shells)) empty_since = time();
}

/** The output from `from` on, and where the next question starts. */
function answer(s, from) {
	if (!(from >= s.first && from <= s.end)) from = s.first;
	let at = s.first, out = '';
	for (let part in s.parts) {
		const n = length(part);
		if (at + n > from && length(out) < PER_ANSWER)
			out += substr(part, max(0, from - at), PER_ANSWER - length(out));
		at += n;
	}
	const next = from + length(out);
	return { data: b64enc(out), at: `${next}`, ended: !!s.ended && next == s.end };
}

function tell(s) {
	const waiting = s.waiting;
	s.waiting = [];
	for (let w in waiting) {
		w.timer?.cancel();
		w.req.reply(answer(s, w.from));
	}
}

function take_output(s) {
	let got = false;
	for (let i = 0; i < 16 && s.master; i++) {
		const data = s.master.read(4096);
		if (!length(data)) break;
		got = true;
		push(s.parts, data);
		s.end += length(data);
	}
	while (s.end - s.first > KEEP)
		s.first += length(shift(s.parts));
	return got;
}

let listen;

function on_output(s) {
	take_output(s);
	// a moment, so a screen that is drawn in pieces arrives as one
	if (length(s.waiting)) s.soon ??= uloop.timer(4, () => { s.soon = null; tell(s); });
	else if (s.end - s.read > AHEAD && time() - s.seen < 15) {
		s.reader?.delete();
		s.reader = null;
	}
}

listen = function(s) {
	if (!s.reader && !s.ended && s.master)
		s.reader = uloop.handle(s.master, () => on_output(s), uloop.ULOOP_READ);
};

function on_exit(s) {
	if (!shells[s.id]) return;
	while (take_output(s));
	s.ended = time();
	s.reader?.delete();
	s.reader = null;
	tell(s);
}

function send_input(s) {
	while (length(s.input) && s.master && !s.ended) {
		const n = s.master.write(substr(s.input, 0, 4096));
		if (!(n > 0)) {
			// the program does not read now
			s.again ??= uloop.timer(20, () => { s.again = null; send_input(s); });
			return;
		}
		s.input = substr(s.input, n);
	}
}

function set_size(s, args) {
	const rows = int(args.rows), cols = int(args.cols);
	if (!(rows >= 2 && rows <= 500 && cols >= 2 && cols <= 1000)) return false;
	return s.master?.ioctl(io.IOC_DIR_WRITE, SET_SIZE, null, chr(rows & 255, rows >> 8, cols & 255, cols >> 8, 0, 0, 0, 0)) != null;
}

/** The shell of root, as in /etc/passwd. */
function login_shell() {
	const root = filter(split(fs.readfile('/etc/passwd') ?? '', '\n'), (l) => substr(l, 0, 5) == 'root:')[0];
	const shell = split(root ?? '', ':')[6];
	return length(shell) && fs.access(shell, 'x') ? shell : '/bin/ash';
}

function new_shell(sid, args) {
	const master = io.open('/dev/ptmx', io.O_RDWR | io.O_NOCTTY | io.O_NONBLOCK | io.O_CLOEXEC);
	if (!master?.grantpt() || !master.unlockpt()) return null;
	const tty = master.ptsname();
	const s = { id: random_id(), sid, master, parts: [], first: 0, end: 0, read: 0, waiting: [], input: '', seen: time() };
	if (!match(tty, /^\/dev\/pts\/[0-9]+$/s) || length(s.id) != 32 || !set_size(s, args)) {
		master.close();
		return null;
	}
	shells[s.id] = s;
	// A service in the background ignores these, and its programs too: Ctrl+C did nothing.
	for (let name in [ 'SIGINT', 'SIGQUIT', 'SIGPIPE' ]) signal(name, 'default');
	// setsid first: the terminal that is opened next then belongs to the shell, so Ctrl+C reaches its programs
	s.process = uloop.process('/usr/bin/setsid', [ '/bin/sh', '-c', `exec <>${tty} >&0 2>&1\n${START}` ], {
		TERM: 'xterm-256color', COLORTERM: 'truecolor', HOME: '/root', USER: 'root', LOGNAME: 'root', SHELL: login_shell(),
		PATH: '/usr/sbin:/usr/bin:/sbin:/bin',
	}, () => on_exit(s));
	signal('SIGPIPE', 'ignore');
	if (!s.process) {
		forget(s);
		return null;
	}
	listen(s);
	return s;
}

/** The shell of the request, only for the login that opened it. */
function mine(req) {
	const s = shells[`${req.args.id ?? ''}`];
	return s && s.sid == req.args.ubus_rpc_session ? s : null;
}

const GONE = { error: 'This terminal is closed.' };

function methods() {
	return {
		'milkflint.terminal.shell': {
			// the shell this login has already, or a new one
			open: {
				args: { rows: 0, cols: 0, ubus_rpc_session: '' },
				call: function(req) {
					const sid = req.args.ubus_rpc_session;
					if (type(sid) != 'string' || !match(sid, /^[0-9a-f]{32}$/s)) return { error: 'Sign in first.' };
					let s = filter(values(shells), (x) => x.sid == sid && !x.ended)[0];
					if (s) set_size(s, req.args);
					else if (length(shells) >= MAX_SHELLS) return { error: 'Too many terminals are open. Close one first.' };
					else s = new_shell(sid, req.args);
					if (!s) return { error: 'The router could not open a terminal.' };
					return { id: s.id, from: `${s.first}`, end: `${s.end}` };
				}
			},
			// waits until there is output
			read: {
				args: { id: '', from: '', ubus_rpc_session: '' },
				call: function(req) {
					const s = mine(req);
					if (!s) return GONE;
					// a string: a night of output does not fit in 32 bits
					const from = int(req.args.from);
					s.seen = time();
					s.read = from >= s.first && from <= s.end ? from : s.first;
					listen(s);
					if (from != s.end || s.ended) return answer(s, from);
					const w = { req, from };
					w.timer = uloop.timer(WAIT, () => {
						s.waiting = filter(s.waiting, (x) => x != w);
						req.reply(answer(s, from));
					});
					push(s.waiting, w);
					req.defer();
				}
			},
			// what is typed, in base64: it can have every byte
			write: {
				args: { id: '', data: '', ubus_rpc_session: '' },
				call: function(req) {
					const s = mine(req);
					if (!s) return GONE;
					const data = type(req.args.data) == 'string' ? b64dec(req.args.data) : null;
					if (data == null || length(s.input) + length(data) > MAX_INPUT) return { error: 'The terminal could not take that.' };
					s.input += data;
					send_input(s);
					return { ok: true };
				}
			},
			size: {
				args: { id: '', rows: 0, cols: 0, ubus_rpc_session: '' },
				call: function(req) {
					const s = mine(req);
					return s ? { ok: set_size(s, req.args) } : GONE;
				}
			},
			close: {
				args: { id: '', ubus_rpc_session: '' },
				call: function(req) {
					const s = mine(req);
					if (s) {
						s.ended ??= time();
						tell(s);
						forget(s);
					}
					return { ok: true };
				}
			},
		},
	};
}

/** Ends the shells of logins that are gone, and then itself. */
let look;
look = function() {
	// "list" does not make a login last longer, unlike the other calls
	const logins = length(shells) ? conn.call('session', 'list', {}, 'multiple') : null;
	const known = {};
	for (let l in logins ?? []) known[l.ubus_rpc_session] = true;
	for (let s in values(shells)) {
		if ((logins && !known[s.sid]) || (s.ended && time() - s.ended > 60)) {
			tell(s);
			forget(s);
		}
		// it waited for a page that is gone
		else if (time() - s.seen >= 15) listen(s);
	}
	if (!length(shells) && time() - empty_since >= 60) {
		uloop.end();
		return;
	}
	uloop.timer(LOOK, look);
};

uloop.init();
conn = connect();
if (!conn || length(conn.list(NAME) ?? []) || !conn.publish(NAME, methods()[NAME])) exit(1);
uloop.timer(LOOK, look);
uloop.run();
