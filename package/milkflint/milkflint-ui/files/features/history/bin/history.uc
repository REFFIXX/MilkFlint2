// History of changes: after a save the page says so, and this compares the
// settings files with the copy from the last time. What differs is one step,
// with the files as they were before it. A change that LuCI or a terminal
// made is found the next time somebody looks. No service runs for it.
'use strict';

import { access, basename, chmod, dirname, lsdir, mkdir, mkdtemp, open, readfile, rename, rmdir, stat, unlink, writefile } from 'fs';
import { cursor } from 'uci';
import * as undo from '/usr/libexec/milkflint/undo.uc';

const PARENT = '/etc/milkflint';
const DIR = PARENT + '/history';
const LAST = DIR + '/last';
const STEPS = DIR + '/steps.json';
const MAX_STEPS = 60;
const MAX_BYTES = 400 * 1024;
// a settings file is small. A bigger one is data of a program.
const MAX_FILE = 96 * 1024;
const MAX_CHANGES = 200;
const SECRET = /(key|pass|psk|secret|token|credential|private|pin$|^sae$)/i;
export const PAGE = /^[a-z0-9-]{1,40}$/s;
export const ID = /^[0-9]{1,12}$/s;

function release() {
	return match(readfile('/etc/openwrt_release') ?? '', /DISTRIB_REVISION='([^']*)'/)?.[1] ?? '';
}

// complete, or not there
function put(path, text) {
	const tmp = `${dirname(path)}/.${basename(path)}.history-new`;
	const f = open(tmp, 'w', 0o600);
	if (!f)
		return false;
	const all = f.write(text) == length(text);
	if (f.close() != true || !all || !rename(tmp, path)) {
		unlink(tmp);
		return false;
	}
	return true;
}

// One at a time: two pages can save at once. It never waits for ever: rpcd
// answers no other page while it waits. A program that is started in here gets
// the lock too, and keeps it as long as it runs, so start none.
function locked(fn) {
	mkdir(PARENT, 0o700);
	mkdir(DIR, 0o700);
	chmod(DIR, 0o700);
	const f = open('/tmp/milkflint-history.lock', 'w', 0o600);
	if (!f)
		return null;
	let mine = false;
	for (let i = 0; i < 50 && !mine; i++) {
		mine = f.lock('xn') == true;
		if (!mine)
			sleep(100);
	}
	if (!mine) {
		f.close();
		return null;
	}
	let r;
	try { r = fn(); }
	catch (e) { f.lock('u'); f.close(); die(e); }
	f.lock('u');
	f.close();
	return r;
}

export function steps() {
	try {
		const s = json(readfile(STEPS) ?? '[]');
		return type(s) == 'array' ? filter(s, (x) => type(x) == 'object' && match(`${x.id}`, ID) && type(x.configs) == 'array') : [];
	}
	catch (e) {
		return [];
	}
};

function names(dir) {
	return filter(lsdir(dir) ?? [], (n) => match(n, undo.NAME) && stat(`${dir}/${n}`)?.type == 'file' && stat(`${dir}/${n}`).size <= MAX_FILE);
}

function before(id) {
	try {
		const b = json(readfile(`${DIR}/${id}.json`) ?? 'null');
		return type(b) == 'object' ? b : null;
	}
	catch (e) {
		return null;
	}
}

// the oldest steps go first
function trim_steps(all) {
	let bytes = 0;
	const kept = [];
	for (let i = length(all) - 1; i >= 0; i--) {
		bytes += stat(`${DIR}/${all[i].id}.json`)?.size ?? 0;
		if (length(kept) >= MAX_STEPS || (length(kept) && bytes > MAX_BYTES))
			break;
		unshift(kept, all[i]);
	}
	const files = map(kept, (s) => `${s.id}.json`);
	for (let f in lsdir(DIR) ?? [])
		if (match(f, /^[0-9]+\.json$/s) && !(f in files))
			unlink(`${DIR}/${f}`);
	return kept;
}

function note_now(page) {
	const known = access(LAST);
	mkdir(LAST, 0o700);
	const old = {}, changed = [];
	for (let n in uniq([ ...names('/etc/config'), ...names(LAST) ])) {
		const is = readfile(`/etc/config/${n}`), was = readfile(`${LAST}/${n}`);
		// a file that grew too big is no longer looked at
		if (is == was || (is != null && length(is) > MAX_FILE))
			continue;
		old[n] = was;
		push(changed, n);
	}
	if (!length(changed))
		return null;
	let step = null;
	if (known) {
		const all = steps();
		step = { id: (length(all) ? all[-1].id : 0) + 1, at: time(), page, configs: sort(changed), release: release() };
		if (!put(`${DIR}/${step.id}.json`, sprintf('%J', old)) || !put(STEPS, sprintf('%J', trim_steps([ ...all, step ]))))
			return null;
	}
	// last: when the power goes before this, the same step is found again
	for (let n in changed) {
		const text = readfile(`/etc/config/${n}`);
		if (text == null)
			unlink(`${LAST}/${n}`);
		else
			put(`${LAST}/${n}`, text);
	}
	return step;
}

// page: the page that saved, or '' when it was something else
export function note(page) {
	return locked(() => note_now(page));
};

export function clear() {
	return locked(function() {
		for (let f in lsdir(DIR) ?? [])
			unlink(`${DIR}/${f}`);
		for (let f in lsdir(LAST) ?? [])
			unlink(`${LAST}/${f}`);
		rmdir(LAST);
		// from here on
		note_now('');
		return true;
	});
};

// ---- what a step changed ----

function sections(text) {
	const dir = mkdtemp('/tmp/milkflint-history.XXXXXX'), out = {};
	if (!dir)
		return out;
	writefile(`${dir}/x`, text ?? '');
	chmod(`${dir}/x`, 0o600);
	const count = {};
	const c = cursor(dir);
	for (let name, s in c.get_all('x') ?? {}) {
		const t = s['.type'];
		let key = name;
		if (s['.anonymous']) {
			count[t] = (count[t] ?? -1) + 1;
			key = `@${t}[${count[t]}]`;
			// a name says more than a number, and stays when another one before it goes
			if (type(s.name) == 'string' && !out[`${t}: ${s.name}`])
				key = `${t}: ${s.name}`;
		}
		out[key] = s;
	}
	unlink(`${dir}/x`);
	rmdir(dir);
	return out;
}

function shown(v) {
	if (v == null)
		return null;
	const text = type(v) == 'array' ? join(', ', v) : `${v}`;
	return length(text) > 160 ? substr(text, 0, 160) + '…' : text;
}

function differ(config, a, b, out) {
	const from = sections(a), to = sections(b);
	for (let key in uniq([ ...keys(from), ...keys(to) ])) {
		const was = from[key], now = to[key];
		const row = { config, section: substr(key, 0, 80), kind: !was ? 'added' : !now ? 'removed' : 'changed', options: [] };
		for (let o in uniq([ ...keys(was ?? {}), ...keys(now ?? {}) ])) {
			if (substr(o, 0, 1) == '.')
				continue;
			const x = shown(was?.[o]), y = shown(now?.[o]);
			if (sprintf('%J', was?.[o]) == sprintf('%J', now?.[o]))
				continue;
			// never what a password is, only that it changed. An address can have one in it too.
			const secret = !!match(o, SECRET) || !!match(`${x} ${y}`, /:\/\/[^\/ ]*@/);
			push(row.options, { name: o, from: secret ? null : x, to: secret ? null : y, secret });
		}
		if (length(row.options) || row.kind != 'changed')
			push(out, row);
		if (length(out) >= MAX_CHANGES)
			return;
	}
}

export function changes(id) {
	const all = steps();
	const at = index(map(all, (s) => `${s.id}`), `${id}`);
	const old = at < 0 ? null : before(id);
	if (!old)
		return null;
	const out = [];
	for (let n in all[at].configs) {
		// as it was after the step: before the next step that has this file, or as it is now
		let after = null, found = false;
		for (let i = at + 1; i < length(all) && !found; i++)
			if (n in all[i].configs) {
				after = before(all[i].id)?.[n];
				found = true;
			}
		if (!found)
			after = readfile(`${LAST}/${n}`);
		differ(n, old[n], after, out);
		if (length(out) >= MAX_CHANGES)
			break;
	}
	return out;
};

// ---- going back ----

// The settings as they were before this step. Undo keeps a copy of those of
// now, and puts them back when no page reaches the router after this.
export function go_back(id) {
	let armed = null;
	const done = locked(function() {
		note_now('');
		const all = steps();
		const at = index(map(all, (s) => `${s.id}`), `${id}`);
		if (at < 0)
			return { error: 'This step is not there any more.' };
		const target = {};
		for (let i = length(all) - 1; i >= at; i--) {
			if (all[i].release != release())
				return { error: 'This step is from before the last upgrade. Its settings may not fit this version.' };
			const old = before(all[i].id);
			if (!old)
				return { error: 'The router can not read this step.' };
			for (let n in all[i].configs)
				if (match(n, undo.NAME))
					target[n] = old[n];
		}
		const configs = filter(keys(target), (n) => target[n] != readfile(`/etc/config/${n}`));
		if (!length(configs))
			return { ok: true, configs, seconds: 0 };
		// uci has changes that wait for a commit in here: they were made for the settings of now
		if (undo.load()?.trial === true && undo.left() > 0)
			return { error: 'You are trying a change. Keep it or undo it first.' };
		const seconds = length(filter(configs, (n) => n in [ 'network', 'wireless', 'uhttpd' ])) ? 180 : 60;
		armed = undo.arm(configs, seconds);
		if (armed == null)
			return { error: 'The router could not keep a copy of the settings, so nothing changed.' };
		for (let n in configs) {
			unlink(`/tmp/.uci/${n}`);
			if (target[n] == null ? !unlink(`/etc/config/${n}`) : !put(`/etc/config/${n}`, target[n])) {
				undo.undo();
				armed = null;
				return { error: 'The router could not write the settings, so the old ones are back.' };
			}
		}
		system([ 'sync' ]);
		note_now('history');
		return { ok: true, configs, seconds };
	});
	// after the lock: this one runs until somebody confirms, and it needs the lock itself
	if (armed != null)
		system([ 'start-stop-daemon', '-S', '-b', '-x', '/usr/libexec/milkflint/undo-timer', '--', armed ]);
	return done ?? { error: 'The history is busy. Try again in a moment.' };
};
