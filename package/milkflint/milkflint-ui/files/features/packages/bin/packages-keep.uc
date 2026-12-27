// The packages someone added to this router, and what became of them after an
// upgrade. An upgrade replaces the whole system, so the names go along with
// the settings, and packages-restore installs them again.
'use strict';

import { basename, glob, mkdir, readfile, rename, stat, unlink, writefile } from 'fs';

const DIR = '/etc/milkflint';
export const LIST = `${DIR}/packages-added`;
export const PENDING = `${DIR}/packages-pending`;
export const FAILED = `${DIR}/packages-failed`;
// Packages that were installed from a file on the page, kept to install them
// again: <name>-<fingerprint>.apk. apk notes the same fingerprint in its world,
// so a copy of another version is not mistaken for this one.
export const COPIES = `${DIR}/packages`;
const COPY = /^([A-Za-z0-9][A-Za-z0-9._+-]*)-([0-9a-f]{40})\.apk$/s;

const NAME = /^([A-Za-z0-9][A-Za-z0-9._+-]*)(@[A-Za-z0-9._-]+)?(.*)$/s;

function lines(path) {
	return filter(split(readfile(path) ?? '', '\n'), (l) => l != '');
}

export function copy_path(name, print) {
	return `${COPIES}/${name}-${print}.apk`;
};

// apk's world: name><Q1 and the fingerprint in base64
function print_of(constraint) {
	const m = match(constraint, /^><Q1([A-Za-z0-9+\/=]+)$/s);
	const raw = m ? b64dec(m[1]) : null;
	return raw != null && length(raw) == 20 ? hexenc(raw) : null;
}

function copies(root) {
	const out = [];
	for (let path in glob(`${root ?? ''}${COPIES}/[!.]*.apk`)) {
		const m = match(basename(path), COPY);
		if (m)
			push(out, { name: m[1], print: m[2], path });
	}
	return out;
}

export function names(db) {
	const out = {};
	for (let line in lines(db))
		if (substr(line, 0, 2) == 'P:')
			out[substr(line, 2)] = true;
	return out;
};

// apk's world is what was asked for, without the packages those pulled in.
// What the firmware has is not added. `file` is a package installed from a
// file: apk then writes its checksum (name><Q1...), and no source has it.
// `print` is there when the router keeps a copy of that file.
export function added(root) {
	const shipped = names(`${root ?? ''}/rom/lib/apk/db/installed`);
	const out = [];
	if (!length(shipped))
		return out;
	for (let line in lines(`${root ?? ''}/etc/apk/world`)) {
		const m = match(line, NAME);
		if (m && !shipped[m[1]])
			push(out, { name: m[1], tag: m[2] ?? '', file: index(m[3], '><') == 0, print: null });
		if (m && !shipped[m[1]]) {
			const print = print_of(m[3]);
			if (print && stat(`${root ?? ''}${copy_path(m[1], print)}`))
				out[-1].print = print;
		}
	}
	return out;
};

export function pending() {
	return map(filter(lines(PENDING), (l) => match(l, /^(package|copy) /s)), (l) => split(split(l, ' ')[1], '@')[0]);
};

export function failed() {
	const here = names('/lib/apk/db/installed');
	const out = [];
	for (let line in lines(FAILED)) {
		const at = index(line, '\t');
		const name = at < 0 ? line : substr(line, 0, at);
		if (!here[name])
			push(out, { name, reason: at < 0 ? '' : substr(line, at + 1) });
	}
	return out;
};

function save(path, rows) {
	if (!length(rows)) {
		unlink(path);
		return true;
	}
	const tmp = `${path}.new`;
	return writefile(tmp, join('\n', rows) + '\n') != null && rename(tmp, path) == true;
}

// Copies of packages that were removed, or that have a newer copy.
export function clean(root) {
	const wanted = {};
	for (let p in added(root))
		if (p.print)
			wanted[`${p.name} ${p.print}`] = true;
	for (let l in lines(`${root ?? ''}${PENDING}`))
		if (index(l, 'copy ') == 0)
			wanted[substr(l, 5)] = true;
	// can be tried again
	const missing = {};
	for (let l in lines(`${root ?? ''}${FAILED}`))
		missing[split(l, '\t')[0]] = true;
	for (let c in copies(root))
		if (!wanted[`${c.name} ${c.print}`] && !missing[c.name])
			unlink(c.path);
};

// Keeps the file that a package was just installed from.
export function keep_copy(name, print, from) {
	const path = copy_path(name, print);
	mkdir(DIR, 0700);
	mkdir(COPIES, 0700);
	if (system([ 'cp', from, `${path}.new` ]) != 0 || !rename(`${path}.new`, path)) {
		unlink(`${path}.new`);
		return false;
	}
	clean();
	return stat(path) != null;
};

// Run by sysupgrade, before an upgrade and for every backup. Returns the files
// that have to go along.
export function keep(root) {
	const at = root ?? '';
	const rows = {};
	for (let p in added(root))
		rows[p.print ? `copy ${p.name} ${p.print}` : p.file ? `file ${p.name}` : `package ${p.name}${p.tag}`] = true;
	// an upgrade before the last one had put everything back
	for (let l in lines(`${at}${PENDING}`))
		rows[l] = true;
	if (length(rows))
		for (let path in glob(`${at}/etc/init.d/[!.]*`)) {
			const name = basename(path);
			// one that came with a package, and was turned off
			if (!stat(`${at}/rom/etc/init.d/${name}`) && !length(glob(`${at}/etc/rc.d/S??${name}`)))
				rows[`off ${name}`] = true;
		}
	clean(root);
	if (!save(`${at}${LIST}`, keys(rows)) || !length(rows))
		return [];
	const files = [ LIST ];
	for (let row in keys(rows)) {
		const m = match(row, /^copy ([^ ]+) ([^ ]+)$/s);
		if (m && stat(`${at}${copy_path(m[1], m[2])}`))
			push(files, copy_path(m[1], m[2]));
	}
	// where the packages came from, and the keys that vouch for it
	for (let path in [ ...glob(`${at}/etc/apk/keys/[!.]*`), ...glob(`${at}/etc/apk/repositories.d/[!.]*.list`) ]) {
		const file = substr(path, length(at));
		if (!stat(`${at}/rom${file}`))
			push(files, file);
	}
	return files;
};

// After an upgrade, or a backup that was put back: the list becomes work to do.
export function begin() {
	return stat(LIST) != null && rename(LIST, PENDING) == true;
};

export function retry() {
	const rows = lines(PENDING);
	const have = copies();
	for (let f in failed()) {
		const mine = filter(have, (c) => c.name == f.name)[0];
		const row = mine ? `copy ${mine.name} ${mine.print}` : `package ${f.name}`;
		if ((mine || f.reason != 'file') && index(rows, row) < 0)
			push(rows, row);
	}
	return save(PENDING, rows) && (unlink(FAILED), true);
};

export function forget() {
	unlink(PENDING);
	unlink(FAILED);
	clean();
};
