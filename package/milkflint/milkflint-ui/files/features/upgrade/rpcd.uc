// rpcd plugin for the "upgrade" feature: check an uploaded firmware image
// (/tmp/firmware.bin, uploaded through cgi-io like LuCI does), then start
// sysupgrade or throw the image away.
// A firmware can also look for its newest release, and fetch it with the checksum of GitHub.
// MilkUI only (a package on someone's own OpenWrt): fetch an image that
// OpenWrt's build service made, and update MilkUI itself.
'use strict';

import { access, popen, readfile, stat, statvfs, unlink, writefile } from 'fs';
import { cursor } from 'uci';
import { newer } from '/usr/libexec/milkflint/watch.uc';

const IMAGE = '/tmp/firmware.bin';
const ADDON = '/usr/share/milkflint/addon';
const FETCH = '/usr/libexec/milkflint/fetch-image';
const FETCH_STATE = '/tmp/milkflint-fetch';
const UPDATE_STATE = '/tmp/milkflint-addon-update';
const SERVER = 'https://sysupgrade.openwrt.org';
// bytes of memory that stay free next to an image
const SPARE = 16 * 1048576;
const PROJECT = 'REFFIXX/MilkFlint2';

function run(cmd) {
	const fd = popen(cmd + ' 2>&1', 'r');
	if (!fd)
		return { code: -1, output: '' };
	const output = fd.read('all');
	const code = fd.close();
	return { code, output };
}

// The build service: OpenWrt's, or the one its owner chose for LuCI's page and owut.
function server() {
	const own = cursor().get('attendedsysupgrade', 'server', 'url');
	const url = type(own) == 'string' ? replace(own, /\/+$/, '') : '';
	return match(url, /^https?:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?$/s) ? url : SERVER;
}

function working(state) {
	const pid = trim(readfile(state + '.pid') ?? '');
	// the number can belong to another program by now
	return match(pid, /^[0-9]+$/s) != null && index(readfile(`/proc/${pid}/cmdline`) ?? '', state) >= 0;
}

// The image that a person picks now is the one that counts: no download may replace it later.
function stop_fetch() {
	if (working(FETCH_STATE))
		system(`kill ${trim(readfile(FETCH_STATE + '.pid'))} 2>/dev/null`);
}

function fetch_status() {
	const said = trim(readfile(FETCH_STATE) ?? '');
	return {
		busy: working(FETCH_STATE),
		bytes: stat(IMAGE + '.part')?.size ?? 0,
		done: said == 'ok' && stat(IMAGE) != null,
		error: said == 'ok' ? '' : said
	};
}

// starts the download of an image, which is kept only when its checksum is right
function get_image(url, sum, size) {
	if (working(FETCH_STATE))
		// the same one, asked for again by a page that was opened anew: go on with it
		return trim(readfile(FETCH_STATE + '.sum') ?? '') == sum
			? { started: true }
			: { started: false, error: 'Another image is on its way already.' };
	// it is here already, from a page that was left before the end
	if (stat(IMAGE) && split(run(`sha256sum ${IMAGE}`).output, ' ')[0] == sum) {
		writefile(FETCH_STATE, 'ok');
		return { started: true };
	}
	unlink(IMAGE);
	unlink(IMAGE + '.part');
	unlink(FETCH_STATE);
	const fs = statvfs('/tmp');
	const room = fs ? fs.bavail * fs.frsize : 0;
	if (size > 0 && room < size + SPARE)
		return { started: false, error: `The image needs ${int((size + SPARE) / 1048576)} MB of memory, and ${int(room / 1048576)} MB is free. Restart the router and try again.` };
	writefile(FETCH_STATE + '.sum', sum);
	system(`${FETCH} '${url}' ${sum} ${IMAGE} ${FETCH_STATE} </dev/null >/dev/null 2>&1 & echo $! > ${FETCH_STATE}.pid`);
	return { started: true };
}

// The newest release of this firmware, and its image for this router. Nothing in the answer is
// trusted: the file has to be one of our own releases, by its address and its name.
function newest_firmware() {
	const board = replace(trim(readfile('/tmp/sysinfo/board_name') ?? ''), ',', '_');
	const running = match(readfile('/etc/openwrt_release') ?? '', /DISTRIB_RELEASE=.([0-9.]+)/)?.[1] ?? '';
	let answer = null;
	try {
		answer = json(run(`curl -fsS -m 15 -H 'Accept: application/vnd.github+json' https://api.github.com/repos/${PROJECT}/releases/latest`).output);
	}
	catch (e) {
		answer = null;
	}
	const tag = answer?.tag_name;
	if (type(tag) != 'string' || !match(tag, /^v[0-9]+\.[0-9]+\.[0-9]+$/s))
		return { running, version: null, newer: false, error: 'GitHub does not answer. Is the router online? If it is, try again in a while.' };
	const from = `https://github.com/${PROJECT}/releases/download/${tag}/`, end = `-${board}-squashfs-sysupgrade.bin`;
	const found = { running, version: substr(tag, 1), newer: newer(tag, running), error: '' };
	for (let a in (type(answer.assets) == 'array') ? answer.assets : []) {
		if (type(a) != 'object')
			continue;
		// GitHub writes the + of a version as %2B
		const name = `${a.name}`, url = from + replace(name, '+', '%2B'), sum = match(`${a.digest}`, /^sha256:([0-9a-f]{64})$/s)?.[1];
		if (board != '' && sum && match(name, /^[A-Za-z0-9_.+-]+$/s) && substr(name, -length(end)) == end && replace(`${a.browser_download_url}`, '+', '%2B') == url)
			return { ...found, image: { name, size: +a.size, url, sha256: sum } };
	}
	return { ...found, error: found.newer ? 'The new version has no image for this router yet. Look again later.' : '' };
}

function newest(name) {
	const text = run(`apk policy ${name}`).output;
	let version = null, best = null;
	for (let line in split(text, '\n')) {
		const m = match(line, /^  ([0-9][A-Za-z0-9._~+-]*):$/s);
		if (m)
			version = m[1];
		else if (version && match(line, /^    (https?:|@)/s) &&
		         (best == null || trim(run(`apk version -t ${version} ${best}`).output) == '>'))
			best = version;
	}
	return best;
}

function addon_status() {
	const installed = trim(readfile(ADDON) ?? '');
	const busy = working(UPDATE_STATE);
	const available = busy ? null : newest('milkflint');
	return {
		installed,
		available,
		newer: available != null && installed != '' && trim(run(`apk version -t ${available} ${installed}`).output) == '>',
		busy,
		error: busy ? '' : trim(readfile(UPDATE_STATE) ?? '')
	};
}

return {
	'milkflint.upgrade': {
		// what the page asks OpenWrt's build service for
		build_info: {
			call: function() {
				if (!access(ADDON))
					return { fits: false };
				return { fits: true, server: server(), efi: stat('/sys/firmware/efi') != null, addon: trim(readfile(ADDON) ?? '') };
			}
		},
		// an image from that service only, and only with the checksum it gave
		fetch: {
			args: { url: '', sha256: '' },
			call: function(req) {
				const url = req.args.url, sum = req.args.sha256, from = server() + '/store/';
				if (!access(ADDON))
					return { started: false, error: 'Upload an image here.' };
				if (type(url) != 'string' || index(url, from) != 0 || length(url) > 500 ||
				    !match(substr(url, length(from)), /^[A-Za-z0-9_.,~+\/-]+$/s) || index(url, '..') >= 0)
					return { started: false, error: 'This address is not of the build service.' };
				if (type(sum) != 'string' || !match(sum, /^[0-9a-f]{64}$/s))
					return { started: false, error: 'The checksum is missing.' };
				return get_image(url, sum);
			}
		},
		fetch_status: {
			call: fetch_status
		},
		// A firmware: is there a newer release?
		newest: {
			call: function() {
				if (access(ADDON))
					return { running: '', version: null, newer: false, error: '' };
				return newest_firmware();
			}
		},
		// Gets that release. The page does not say which file: this looks again.
		fetch_newest: {
			call: function() {
				if (access(ADDON))
					return { started: false, error: 'This is for a firmware.' };
				const found = newest_firmware();
				if (!found.image || !found.newer)
					return { started: false, error: found.error || 'You have the newest version.' };
				return get_image(found.image.url, found.image.sha256, found.image.size);
			}
		},
		addon_status: {
			call: addon_status
		},
		addon_check: {
			call: function() {
				if (!access(ADDON))
					return { installed: '', available: null, newer: false, busy: false, error: '' };
				unlink(UPDATE_STATE);
				const got = working(UPDATE_STATE) ? { code: 0 } : run('apk --wait 20 update');
				const status = addon_status();
				// other sources may fail: what counts is that this one answered
				return status.available == null && !status.busy
					? { ...status, error: 'The source of MilkFlint2 does not answer. Is the router online?', output: substr(trim(got.output ?? ''), -600) }
					: status;
			}
		},
		addon_update: {
			call: function() {
				if (!access(ADDON) || working(UPDATE_STATE))
					return { started: false };
				unlink(UPDATE_STATE);
				// "add -u", not "upgrade": one that was installed from a file is held at its version
				system(`(apk --wait 60 add -u milkflint > ${UPDATE_STATE}.log 2>&1 || tail -c 600 ${UPDATE_STATE}.log > ${UPDATE_STATE}; rm -f ${UPDATE_STATE}.log) </dev/null >/dev/null 2>&1 & echo $! > ${UPDATE_STATE}.pid`);
				return { started: true };
			}
		},
		check: {
			call: function() {
				stop_fetch();
				const st = stat(IMAGE);
				if (!st)
					return { present: false };
				const sum = run(`sha256sum ${IMAGE}`);
				const test = run(`/sbin/sysupgrade --test ${IMAGE}`);
				return {
					present: true,
					size: st.size,
					sha256: split(sum.output, ' ')[0],
					test_ok: test.code == 0,
					test_output: trim(test.output)
				};
			}
		},
		// keep: keep settings; force: install although the checks failed
		start: {
			args: { keep: true, force: false },
			call: function(req) {
				if (!stat(IMAGE))
					return { started: false, error: 'No firmware image found.' };
				// it would replace the image that was checked
				if (working(FETCH_STATE))
					return { started: false, error: 'Another image is still on its way. Wait for it, or remove it.' };
				if (type(req.args?.keep) != 'bool')
					return { started: false, error: 'Explicit keep-settings choice is required.' };
				const force = req.args?.force === true;
				if (!force) {
					const test = run(`/sbin/sysupgrade --test ${IMAGE}`);
					if (test.code != 0)
						return { started: false, error: trim(test.output) || 'Firmware image failed validation.' };
				}
				let opts = '';
				if (req.args.keep === false)
					opts += ' -n';
				if (force)
					opts += ' -F';
				system(`(sleep 2; /sbin/sysupgrade${opts} ${IMAGE}) > /dev/null 2>&1 &`);
				return { started: true };
			}
		},
		discard: {
			call: function() {
				stop_fetch();
				unlink(IMAGE);
				return { discarded: true };
			}
		}
	}
};
