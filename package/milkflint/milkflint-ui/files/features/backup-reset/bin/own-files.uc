// The files and folders that a person wants in every backup and upgrade: OpenWrt's own list,
// /etc/sysupgrade.conf, which LuCI shows too. Its comments stay. sysupgrade hands each line to
// `find` in a shell without quotes, so a name with a space, or a character of the shell, would
// not be kept, or worse.
'use strict';

import { lstat, popen, readfile, rename, unlink, writefile } from 'fs';

const LIST = '/etc/sysupgrade.conf';
export const MAX_FILES = 64;
// gone at each start, or a system of its own: nothing to keep there
const NOT_HERE = /^\/(dev|proc|sys|tmp|var|rom|overlay|mnt|run)(\/|$)/s;

/** What is wrong with a path: absolute, letters, here, or null when it is fine. */
export function wrong(path) {
	if (type(path) != 'string' || !match(path, /^\/[^\/]/s) || length(path) > 255)
		return 'absolute';
	if (!match(path, /^[A-Za-z0-9._+@%:=,\/*-]+$/s))
		return 'letters';
	if (match(path, /(^|\/)\.\.?(\/|$)/s) || match(path, NOT_HERE))
		return 'here';
	return null;
};

function lines(text) {
	return split(rtrim(text ?? '', '\n'), '\n');
}

function is_path(line) {
	return length(trim(line)) > 0 && substr(line, 0, 1) != '#';
}

/** The text of the list with these paths: comments stay where they are, new paths come last. */
export function edited(text, paths) {
	const out = [], left = { };
	for (let p in paths)
		left[p] = true;
	for (let line in lines(text)) {
		if (!is_path(line)) {
			push(out, line);
			continue;
		}
		const p = trim(line);
		if (left[p]) {
			push(out, p);
			delete left[p];
		}
	}
	for (let p in paths)
		if (left[p]) {
			push(out, p);
			delete left[p];
		}
	return replace(join('\n', out), /^\n+/s, '') + '\n';
};

// what it takes in KB, or null when there is nothing. A path that is not safe in a shell gets no size.
function size_kb(path) {
	if (wrong(path) != null)
		return null;
	const p = popen(`du -skxc ${path} 2>/dev/null | tail -n 1`);
	const m = match(p?.read('all') ?? '', /^([0-9]+)/);
	p?.close();
	return index(path, '*') < 0 && lstat(replace(path, /\/+$/, '')) == null ? null : m ? +m[1] : null;
}

/** [ { path, kb } ], where kb is null for what is not there (yet). */
export function own_files() {
	const seen = {}, out = [];
	for (let line in lines(readfile(LIST))) {
		const path = trim(line);
		if (!is_path(path) || seen[path])
			continue;
		seen[path] = true;
		push(out, { path, kb: size_kb(path) });
	}
	return out;
};

export function save_own_files(paths) {
	if (type(paths) != 'array' || length(paths) > MAX_FILES)
		return { error: 'input' };
	const old = {};
	for (let l in lines(readfile(LIST)))
		old[trim(l)] = true;
	for (let p in paths) {
		// a line that somebody wrote there by hand may stay
		const why = type(p) == 'string' && old[p] && is_path(p) ? null : wrong(p);
		if (why != null)
			return { error: why };
	}
	const next = `${LIST}.new`;
	if (writefile(next, edited(readfile(LIST), paths)) == null || !rename(next, LIST)) {
		unlink(next);
		return { error: 'write' };
	}
	return { files: own_files() };
};
