// Safe native apk package manager (ui feature "packages"): lists installed
// packages with MilkFlint-pinned core builds locked, searches configured
// indexes, refreshes indexes, and installs/removes non-core packages while
// blocking mismatched snapshot kmod-* installs and protecting runtime deps.
'use strict';

import { access, popen, readfile, stat, statvfs, unlink, writefile } from 'fs';
import { cursor } from 'uci';
import * as kept from '/usr/libexec/milkflint/packages-keep.uc';

const DB = '/lib/apk/db/installed';
const WORLD = '/etc/apk/world';
const MAX_OUTPUT = 8000;
const MAX_RESULTS = 80;
// The page uploads a package here.
const UPLOAD = '/tmp/milkflint-package.apk';
const MAX_FILE = 64 * 1024 * 1024;

// Packages essential to the router/UI/SSH that must never be removed or
// overwritten from public snapshot feeds via this UI.
const PROTECTED = {
	'base-files': true,
	'busybox': true,
	'ca-bundle': true,
	'dropbear': true,
	'firewall4': true,
	'kernel': true,
	'libc': true,
	'libgcc1': true,
	'luci-base': true,
	'milkflint-ui': true,
	'mkf2fs': true,
	'mt7986-wo-firmware': true,
	'netifd': true,
	'nftables': true,
	'openwrt-keyring': true,
	'procd': true,
	'rpcd': true,
	'rpcd-mod-iwinfo': true,
	'rpcd-mod-ucode': true,
	'ubus': true,
	'uci': true,
	'ucode': true,
	'ucode-mod-fs': true,
	'ucode-mod-nl80211': true,
	'ucode-mod-resolv': true,
	'ucode-mod-socket': true,
	'ucode-mod-uci': true,
	'uhttpd': true,
	'uhttpd-mod-ubus': true,
	'uhttpd-mod-ucode': true,
	'wpad-mbedtls': true,
};

// Part of this firmware. On someone's own OpenWrt they are the owner's.
const OF_FIRMWARE = {
	'adguardhome': true,
	'banip': true,
	'burrow': true,
	'burrow-airvpn': true,
	'burrow-ivpn': true,
	'burrow-mullvad': true,
	'burrow-nord': true,
	'burrow-proton': true,
	'burrow-wireguard': true,
	'curl': true,
	'dnsproxy': true,
	'e2fsprogs': true,
	'ethtool': true,
	'f2fsck': true,
	'glinet-panel-ui': true,
	'luci-app-burrow': true,
	'luci-app-log-viewer': true,
	'luci-theme-footstrap': true,
	'mesh11sd': true,
	'milkflint-bcrypt': true,
	'milkflint2-lcd-control': true,
	'mkf2fs': true,
	'usteer': true,
	'wireguard-tools': true,
};
const ADDON = access('/usr/share/milkflint/addon') == true;

// What a page of MilkUI can install by itself, on someone's own OpenWrt: nothing else can be asked
// for this way. `mb`: the room it takes. `off`: its service starts with the install, but its page
// has a switch, so it waits for that.
const NEED = {
	'adguardhome': { packages: [ 'adguardhome' ], mb: 40, off: 'adguardhome' },
	'banip': { packages: [ 'banip' ], mb: 3, off: 'banip' },
	'data-statistics': { packages: [ 'nlbwmon' ], mb: 2 },
	'zram': { packages: [ 'zram-swap' ], mb: 1 },
	'dns': { packages: [ 'dnsproxy' ], mb: 14, off: 'dnsproxy' },
	'iphone': { packages: [ 'kmod-usb-net-ipheth', 'usbmuxd' ], mb: 10 },
	'mwan3': { packages: [ 'mwan3' ], mb: 2, off: 'mwan3' },
	'sqm': { packages: [ 'sqm-scripts' ], mb: 2 },
	'tailscale': { packages: [ 'tailscale' ], mb: 40, off: 'tailscale' },
	'upnp': { packages: [ 'miniupnpd-nftables' ], mb: 2, off: 'miniupnpd' },
	'wireguard': { packages: [ 'kmod-wireguard', 'wireguard-tools' ], mb: 2 },
};
const NEED_STATE = '/tmp/milkflint-need';

function need_busy() {
	const pid = trim(readfile(NEED_STATE + '.pid') ?? '');
	return match(pid, /^[0-9]+$/s) != null && stat(`/proc/${pid}`) != null;
}

function need_status() {
	const busy = need_busy();
	const said = busy ? '' : trim(readfile(NEED_STATE) ?? '');
	return { busy, page: trim(readfile(NEED_STATE + '.page') ?? ''), ok: said == 'ok', error: said == 'ok' ? '' : said };
}

function is_protected(name) {
	return !!PROTECTED[name] || (!ADDON && (!!OF_FIRMWARE[name] || match(name, /-wo-firmware$/) != null));
}

function sh_quote(s) {
	return "'" + replace(s, "'", "'\\''") + "'";
}

// Reject leading '-' so apk never interprets package names as CLI options.
function valid_pkg(name) {
	return type(name) == 'string' && match(name, /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/s) != null;
}

function is_kmod(name) {
	return index(name, 'kmod-') == 0;
}

function read_pins() {
	const pins = {};
	for (let line in split(readfile(WORLD) ?? '', '\n')) {
		const t = trim(line);
		if (t == '' || substr(t, 0, 1) == '!')
			continue;
		const m = match(t, /^([A-Za-z0-9][A-Za-z0-9._+-]*)(@[A-Za-z0-9._-]+)?([=<>~]+)(.+)$/s);
		// name><Q1...: installed from a file, which holds nothing back
		if (m && m[3] != '><')
			pins[m[1]] = m[3] + m[4];
	}
	return pins;
}

function read_installed() {
	const pins = read_pins();
	const out = [];
	const text = readfile(DB) ?? '';
	let cur = {};
	const flush = () => {
		if (cur.name && cur.version) {
			const pinned = pins[cur.name] != null;
			out[length(out)] = {
				name: cur.name,
				version: cur.version,
				description: cur.description ?? '',
				size: match(cur.size ?? '', /^[0-9]+$/s) ? +cur.size : 0,
				pinned,
				locked: pinned || is_protected(cur.name) || is_kmod(cur.name),
				is_kmod: is_kmod(cur.name)
			};
		}
		cur = {};
	};
	for (let line in split(text, '\n')) {
		if (line == '') {
			flush();
			continue;
		}
		const k = substr(line, 0, 2);
		const v = substr(line, 2);
		if (k == 'P:') cur.name = v;
		else if (k == 'V:') cur.version = v;
		else if (k == 'T:') cur.description = v;
		else if (k == 'I:') cur.size = v;
	}
	flush();
	return sort(out, (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

function run_apk(cmd, timeout_s, from_head) {
	const limit = timeout_s ?? 60;
	const wrapped = `( exec ${cmd} 2>&1 ) & p=$!; ( s=""; trap 'kill $s 2>/dev/null; wait $s 2>/dev/null; exit 0' TERM; sleep ${limit} & s=$!; wait $s || exit 0; kill -TERM $p 2>/dev/null; sleep 1 & s=$!; wait $s || exit 0; kill -KILL $p 2>/dev/null ) >/dev/null 2>&1 & w=$!; wait $p; rc=$?; kill -TERM $w 2>/dev/null; wait $w 2>/dev/null; exit $rc`;
	const p = popen(wrapped, 'r');
	if (!p)
		return { ok: false, output: 'Could not run apk.', truncated: false };
	const raw = p.read('all') ?? '';
	const rc = p.close();
	if (rc == 143 || rc == 137)
		return { ok: false, output: 'Timed out waiting for apk. Check internet connectivity or retry.', truncated: false };
	const truncated = length(raw) > MAX_OUTPUT;
	return {
		ok: rc == 0,
		truncated,
		output: truncated ? (from_head ? substr(raw, 0, MAX_OUTPUT) : substr(raw, -MAX_OUTPUT)) : trim(raw)
	};
}

function search_packages(query) {
	const q = trim(query ?? '');
	if (type(q) != 'string' || !match(q, /^[A-Za-z0-9][A-Za-z0-9._+-]{1,47}$/s))
		return { error: 'Enter 2–48 letters, digits, dots, underscores, plus, or dashes (starting with a letter or digit).', results: [] };
	const installed = {};
	for (let p in read_installed())
		installed[p.name] = p;
	const r = run_apk(`apk search -v -d -- ${sh_quote(q)}`, 20, true);
	if (!r.ok && r.output == '')
		return { error: 'Could not search packages.', results: [] };
	const out = [];
	const seen = {};
	for (let line in split(r.output ?? '', '\n')) {
		const t = trim(line);
		if (t == '')
			continue;
		// Typical apk search -v -d output: "tcpdump-4.99.5-r1 - Network monitoring..."
		const m = match(t, /^([A-Za-z0-9][A-Za-z0-9._+-]*)-([0-9][A-Za-z0-9._~+-]*)[ \t]+-[ \t]+(.*)$/s);
		if (!m)
			continue;
		const name = m[1];
		const version = m[2];
		const description = m[3];
		if (!valid_pkg(name) || seen[name])
			continue;
		seen[name] = true;
		const inst = installed[name];
		push(out, {
			name,
			version,
			description,
			installed: inst != null,
			locked: inst?.locked == true || is_protected(name) || is_kmod(name),
			is_kmod: is_kmod(name)
		});
		if (length(out) >= MAX_RESULTS)
			break;
	}
	return { results: sort(out, (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0) };
}

// Name, version and fingerprint of a package file, or null. The first lines
// have them; the list of its files, which can be long, comes after.
function read_file(path) {
	const p = popen(`apk adbdump -- ${sh_quote(path)} 2>/dev/null`, 'r');
	if (!p)
		return null;
	const out = {};
	for (let i = 0; i < 200; i++) {
		const line = p.read('line');
		if (!line || index(line, 'paths:') == 0)
			break;
		const m = match(line, /^  (name|version|hashes): ([^ \n]+)\n?$/s);
		if (m && out[m[1]] == null)
			out[m[1]] = m[2];
	}
	p.close();
	return valid_pkg(out.name) && match(out.hashes ?? '', /^[0-9a-f]{40}$/s) ? out : null;
}

function install_file() {
	const size = stat(UPLOAD)?.size;
	if (!size)
		return { ok: false, output: 'The file did not arrive. Try again.' };
	if (size > MAX_FILE)
		return { ok: false, output: 'That file is too big for a package.' };
	const file = read_file(UPLOAD);
	if (!file)
		return { ok: false, output: 'This is not a package for this router. It needs an .apk file for OpenWrt 25.12 or later; an .ipk file is for older versions.' };
	if (is_kmod(file.name))
		return { ok: false, output: 'Blocked: a kernel module only works with the firmware it was made for.' };
	if (is_protected(file.name) || read_pins()[file.name] != null)
		return { ok: false, output: `Blocked: ${file.name} is part of the firmware.` };
	const r = run_apk(`apk add --allow-untrusted -- ${UPLOAD}`, 180);
	if (!r.ok)
		return { ...r, name: file.name };
	const fs = statvfs('/etc');
	const room = fs ? fs.bavail * fs.frsize : 0;
	const kept_copy = room > size + 8 * 1024 * 1024 && kept.keep_copy(file.name, file.hashes, UPLOAD);
	return { ...r, name: file.name, version: file.version, copy: kept_copy };
}

// What an upgrade does with the packages someone added.
function restore_status() {
	return {
		enabled: cursor().get('milkflint', 'packages', 'restore') != '0',
		added: map(kept.added(), (p) => ({ name: p.name, file: p.file, copy: p.print != null })),
		pending: kept.pending(),
		failed: kept.failed()
	};
}

return {
	'milkflint.packages': {
		restore_status: {
			call: restore_status
		},
		set_restore: {
			args: { enabled: true },
			call: function(req) {
				const uci = cursor();
				uci.set('milkflint', 'packages', 'packages');
				uci.set('milkflint', 'packages', 'restore', req.args.enabled === false ? '0' : '1');
				uci.commit('milkflint');
				return restore_status();
			}
		},
		// again: try the ones that failed once more; otherwise forget them
		restore: {
			args: { again: true },
			call: function(req) {
				if (req.args.again === false) {
					system('/etc/init.d/milkflint-packages stop >/dev/null 2>&1');
					kept.forget();
				} else if (kept.retry())
					system('/etc/init.d/milkflint-packages restart >/dev/null 2>&1');
				return restore_status();
			}
		},
		list: {
			call: function() {
				const pkgs = read_installed();
				return { packages: pkgs };
			}
		},
		search: {
			args: { query: '' },
			call: function(req) {
				return search_packages(req.args.query);
			}
		},
		update: {
			call: function() {
				return run_apk('apk update', 60);
			}
		},
		install: {
			args: { name: '' },
			call: function(req) {
				const name = req.args.name;
				if (!valid_pkg(name))
					return { ok: false, output: 'Invalid package name.' };
				if (is_kmod(name))
					return {
						ok: false,
						output: 'Blocked: snapshot kmod-* kernel modules do not match the kernel of this router.'
					};
				if (is_protected(name))
					return {
						ok: false,
						output: `Blocked: ${name} is a core protected package managed by the firmware image.`
					};
				const pins = read_pins();
				if (pins[name] != null)
					return {
						ok: false,
						output: `${name} is pinned to MilkFlint2’s built-in version (${pins[name]}).`
					};
				return run_apk(`apk add -- ${sh_quote(name)}`, 60);
			}
		},
		need_status: {
			call: need_status
		},
		need: {
			args: { page: '' },
			call: function(req) {
				const page = req.args.page;
				const what = type(page) == 'string' && exists(NEED, page) ? NEED[page] : null;
				if (!ADDON || !what)
					return { ...need_status(), error: 'This page has nothing to install.' };
				if (need_busy())
					return { ...need_status(), error: 'Another package is being installed. Wait for it to finish.' };
				const fs = statvfs('/etc');
				const room = fs ? int(fs.bavail * fs.frsize / 1048576) : 0;
				if (room < what.mb)
					return { ...need_status(), error: `There is ${room} MB free on the router, and this needs about ${what.mb} MB.` };
				unlink(NEED_STATE);
				writefile(NEED_STATE + '.page', page);
				const off = what.off ? ` && { /etc/init.d/${what.off} stop; /etc/init.d/${what.off} disable; true; }` : '';
				const log = NEED_STATE + '.log';
				system(`(apk --wait 60 update >${log} 2>&1; if apk --wait 60 add ${join(' ', what.packages)} >${log} 2>&1${off}; then echo ok >${NEED_STATE}; else tail -c 800 ${log} >${NEED_STATE}; fi; rm -f ${log}) </dev/null >/dev/null 2>&1 & echo $! > ${NEED_STATE}.pid`);
				return need_status();
			}
		},
		// the file that the page has uploaded
		install_file: {
			call: function() {
				const r = install_file();
				unlink(UPLOAD);
				return r;
			}
		},
		remove: {
			args: { name: '' },
			call: function(req) {
				const name = req.args.name;
				if (!valid_pkg(name))
					return { ok: false, output: 'Invalid package name.' };
				if (is_protected(name) || is_kmod(name))
					return {
						ok: false,
						output: `Blocked: ${name} is protected because the router depends on it.`
					};
				const pins = read_pins();
				if (pins[name] != null)
					return {
						ok: false,
						output: `${name} is pinned to MilkFlint2’s built-in build and cannot be removed here.`
					};
				const r = run_apk(`apk del -- ${sh_quote(name)}`, 60);
				if (r.ok)
					kept.clean();
				return r;
			}
		}
	}
};
