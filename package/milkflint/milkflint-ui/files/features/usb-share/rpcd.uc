// USB disks, Samba shares, and MiniDLNA. Samba and NFS stay off until
// milkflint.usb.sharing is 1. MiniDLNA stays off until milkflint.usb.dlna
// is 1 and there is a folder under /mnt/. The two switches are independent.
'use strict';

import { cursor } from 'uci';
import { lsdir, lstat, readfile, readlink, realpath, rmdir, stat, writefile } from 'fs';

function enabled() {
	return cursor().get('milkflint', 'usb', 'sharing') == '1';
}

function disks() {
	const out = [];
	for (let name in lsdir('/sys/block') ?? []) {
		if (!match(name, /^sd[a-z]+$/))
			continue;
		if (trim(readfile(`/sys/block/${name}/removable`) ?? '') != '1' && index(readlink(`/sys/block/${name}`) ?? '', '/usb') < 0)
			continue;
		const size = +trim(readfile(`/sys/block/${name}/size`) ?? '0') * 512;
		const parts = [];
		for (let part in lsdir(`/sys/block/${name}`) ?? []) {
			if (!match(part, /^sd[a-z]+[0-9]+$/) || substr(part, 0, length(name)) != name)
				continue;
			const psize = +trim(readfile(`/sys/block/${name}/${part}/size`) ?? '0') * 512;
			push(parts, { name: part, bytes: psize, mount: mount_of(part) });
		}
		push(out, { name, bytes: size, parts });
	}
	return out;
}

function mount_of(dev) {
	for (let line in split(readfile('/proc/mounts') ?? '', '\n')) {
		const f = split(line, ' ');
		if (f[0] == '/dev/' + dev)
			return f[1];
	}
	return '';
}

function shares() {
	const out = [];
	cursor().foreach('samba4', 'sambashare', function(s) {
		push(out, {
			section: s['.name'] ?? '',
			name: s.name ?? '',
			path: s.path ?? '',
			readOnly: s.read_only != 'no',
			guest: s.guest_ok == 'yes',
		});
	});
	return out;
}

function service(on) {
	if (type(on) != 'bool')
		return;
	if (on) {
		system('/etc/init.d/samba4 enable >/dev/null 2>&1');
		system('/etc/init.d/samba4 restart >/dev/null 2>&1');
		write_exports();
		system('/etc/init.d/nfsd enable >/dev/null 2>&1');
		system('/etc/init.d/nfsd restart >/dev/null 2>&1');
		system('/etc/init.d/wsdd2 enable >/dev/null 2>&1');
		system('/etc/init.d/wsdd2 restart >/dev/null 2>&1');
	} else {
		system('/etc/init.d/wsdd2 stop >/dev/null 2>&1');
		system('/etc/init.d/wsdd2 disable >/dev/null 2>&1');
		system('/etc/init.d/samba4 stop >/dev/null 2>&1');
		system('/etc/init.d/samba4 disable >/dev/null 2>&1');
		system('/etc/init.d/nfsd stop >/dev/null 2>&1');
		system('/etc/init.d/nfsd disable >/dev/null 2>&1');
	}
}

function is_mounted_path(path) {
	const norm = replace(path, /\/+$/, '');
	for (let line in split(readfile('/proc/mounts') ?? '', '\n')) {
		const mp = replace(split(line, ' ')[1] ?? '', '\\040', ' ');
		if (substr(mp, 0, 5) != '/mnt/')
			continue;
		const mp_norm = replace(mp, /\/+$/, '');
		if (norm == mp_norm || substr(norm, 0, length(mp_norm) + 1) == mp_norm + '/')
			return true;
	}
	return false;
}

function has_symlink(norm) {
	const parts = split(norm, '/');
	while (length(parts) > 2) {
		const cur = join('/', parts);
		const ls = lstat(cur);
		if (ls != null) {
			if (ls.type == 'symlink')
				return true;
			const real = realpath(cur);
			return real == null || real != cur || substr(real, 0, 5) != '/mnt/';
		}
		pop(parts);
	}
	return false;
}

function safe_path(path) {
	if (type(path) != 'string' ||
		substr(path, 0, 5) != '/mnt/' ||
		index(path, '..') >= 0 ||
		index(path, '//') >= 0 ||
		index(path, "'") >= 0 ||
		index(path, '"') >= 0 ||
		index(path, '*') >= 0 ||
		index(path, '\\') >= 0 ||
		index(path, '\n') >= 0 ||
		index(path, '\r') >= 0 ||
		index(path, '\0') >= 0 ||
		match(path, /[[:cntrl:]]/) != null)
		return false;
	const norm = replace(path, /\/+$/, '');
	if (length(norm) <= 5 || substr(norm, 0, 5) != '/mnt/')
		return false;
	if (!is_mounted_path(norm) || has_symlink(norm))
		return false;
	return true;
}

function ipv4_to_int(ip) {
	if (type(ip) != 'string')
		return null;
	const p = split(trim(ip), '.');
	if (length(p) != 4)
		return null;
	let n = 0;
	for (let part in p) {
		if (!match(part, /^[0-9]{1,3}$/))
			return null;
		const b = int(part);
		if (b < 0 || b > 255)
			return null;
		n = (n * 256) + b;
	}
	return n;
}

function int_to_ipv4(n) {
	return `${(n >> 24) & 255}.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

function mask_to_prefix(mask) {
	const m = ipv4_to_int(mask);
	if (m == null)
		return null;
	let bits = 0;
	let seen_zero = false;
	for (let i = 31; i >= 0; i--) {
		const bit = (m >> i) & 1;
		if (bit == 1) {
			if (seen_zero)
				return null;
			bits++;
		} else {
			seen_zero = true;
		}
	}
	return bits;
}

function lan_subnet() {
	const c = cursor();
	const raw_ip = c.get('network', 'lan', 'ipaddr');
	const ip_val = type(raw_ip) == 'array' ? raw_ip[0] : raw_ip;
	if (type(ip_val) != 'string' || trim(ip_val) == '')
		return null;
	let ip_str = trim(ip_val);
	let prefix = null;
	const slash = index(ip_str, '/');
	if (slash >= 0) {
		const pstr = substr(ip_str, slash + 1);
		ip_str = substr(ip_str, 0, slash);
		if (!match(pstr, /^[0-9]{1,2}$/))
			return null;
		prefix = int(pstr);
	} else {
		prefix = mask_to_prefix(c.get('network', 'lan', 'netmask'));
	}
	if (prefix == null || prefix < 1 || prefix > 32)
		return null;
	const ip_n = ipv4_to_int(ip_str);
	if (ip_n == null)
		return null;
	const host_mask = (1 << (32 - prefix)) - 1;
	const net_n = ip_n - (ip_n % (host_mask + 1));
	return `${int_to_ipv4(net_n)}/${prefix}`;
}

function write_exports() {
	let text = '# MilkFlint USB shares. Rewritten when sharing is saved.\n';
	const subnet = lan_subnet();
	if (subnet != null) {
		cursor().foreach('samba4', 'sambashare', function(s) {
			if (s.guest_ok != 'yes')
				return;
			const path = s.path ?? '';
			if (!safe_path(path))
				return;
			const norm = replace(path, /\/+$/, '');
			if (stat(norm)?.type != 'directory')
				return;
			const mode = s.read_only == 'no' ? 'rw' : 'ro';
			const quoted = (index(norm, ' ') >= 0 || index(norm, '\t') >= 0) ? `"${norm}"` : norm;
			text += `${quoted} ${subnet}(${mode},sync,no_subtree_check)\n`;
		});
	}
	writefile('/etc/exports', text);
}

function safe_dev(name) {
	return type(name) == 'string' && match(name, /^sd[a-z]+[0-9]*$/) != null;
}

function dlna_on() {
	return cursor().get('milkflint', 'usb', 'dlna') == '1';
}

function safe_media(path) {
	return safe_path(path);
}

function media_dirs() {
	const out = [];
	const seen = {};
	cursor().foreach('samba4', 'sambashare', function(s) {
		const path = s.path ?? '';
		if (!safe_media(path) || seen[path])
			return;
		seen[path] = true;
		push(out, path);
	});
	if (length(out))
		return out;
	for (let line in split(readfile('/proc/mounts') ?? '', '\n')) {
		const path = split(line, ' ')[1] ?? '';
		if (!safe_media(path) || seen[path])
			continue;
		seen[path] = true;
		push(out, path);
	}
	return out;
}

function apply_dlna() {
	const c = cursor();
	c.set('minidlna', 'config', 'minidlna');
	const dirs = media_dirs();
	if (!dlna_on() || !length(dirs)) {
		c.set('minidlna', 'config', 'enabled', '0');
		c.commit('minidlna');
		system('/etc/init.d/minidlna stop >/dev/null 2>&1');
		system('/etc/init.d/minidlna disable >/dev/null 2>&1');
		return false;
	}
	c.set('minidlna', 'config', 'enabled', '1');
	c.set('minidlna', 'config', 'user', 'root');
	c.set('minidlna', 'config', 'friendly_name', 'MilkFlint');
	c.set('minidlna', 'config', 'interface', 'br-lan');
	c.set('minidlna', 'config', 'port', '8200');
	c.set('minidlna', 'config', 'inotify', '1');
	c.set('minidlna', 'config', 'media_dir', dirs);
	c.commit('minidlna');
	system('/etc/init.d/minidlna enable >/dev/null 2>&1');
	system('/etc/init.d/minidlna restart >/dev/null 2>&1');
	return true;
}

return {
	'milkflint.usb': {
		status: {
			call: function() {
				return { enabled: enabled(), dlna: dlna_on(), folders: length(media_dirs()) > 0, disks: disks(), shares: shares() };
			}
		},
		set_enabled: {
			args: { enabled: false },
			call: function(req) {
				if (type(req.args.enabled) != 'bool')
					return { enabled: enabled(), error: 'enabled' };
				const c = cursor();
				c.set('milkflint', 'usb', 'usb');
				c.set('milkflint', 'usb', 'sharing', req.args.enabled ? '1' : '0');
				c.commit('milkflint');
				service(req.args.enabled);
				return { enabled: enabled() };
			}
		},
		mount: {
			args: { dev: '', on: true },
			call: function(req) {
				const dev = req.args.dev;
				if (!safe_dev(dev))
					return { ok: false, mount: '' };
				const point = req.args.on ? ('/mnt/' + dev) : (mount_of(dev) || ('/mnt/' + dev));
				let rc = 0;
				if (req.args.on) {
					system(`mkdir -p '${point}'`);
					rc = system(`mount /dev/${dev} '${point}' >/dev/null 2>&1`);
					if (rc != 0 && mount_of(dev) == '')
						rmdir(point);
				} else {
					system('/etc/init.d/minidlna stop >/dev/null 2>&1');
					system('/etc/init.d/wsdd2 stop >/dev/null 2>&1');
					system('/etc/init.d/samba4 stop >/dev/null 2>&1');
					system('/etc/init.d/nfsd stop >/dev/null 2>&1');
					rc = system(`umount '${point}' >/dev/null 2>&1`);
					if (enabled())
						service(true);
				}
				apply_dlna();
				return { ok: rc == 0, mount: mount_of(dev) };
			}
		},
		save_share: {
			args: { section: '', name: '', path: '', readOnly: true, guest: true, remove: false },
			call: function(req) {
				const name = req.args.name;
				const path = req.args.path;
				const c = cursor();
				if (req.args.remove) {
					if (type(req.args.section) != 'string' || !match(req.args.section, /^[A-Za-z0-9_]+$/))
						return { ok: false };
					if (c.get('samba4', req.args.section) != 'sambashare')
						return { ok: false };
					c.delete('samba4', req.args.section);
				} else {
					if (type(name) != 'string' || !match(name, /^[A-Za-z0-9._-]{1,32}$/) || !safe_path(path))
						return { ok: false };
					let section = req.args.section;
					if (type(section) == 'string' && match(section, /^[A-Za-z0-9_]+$/)) {
						const existing = c.get('samba4', section);
						if (existing != null && existing != 'sambashare')
							return { ok: false };
					} else {
						section = c.add('samba4', 'sambashare');
					}
					if (!section || !match(section, /^[A-Za-z0-9_]+$/))
						return { ok: false };
					c.set('samba4', section, 'sambashare');
					c.set('samba4', section, 'name', name);
					c.set('samba4', section, 'path', path);
					c.set('samba4', section, 'read_only', req.args.readOnly ? 'yes' : 'no');
					c.set('samba4', section, 'guest_ok', req.args.guest ? 'yes' : 'no');
					c.set('samba4', section, 'create_mask', '0664');
					c.set('samba4', section, 'dir_mask', '0775');
				}
				c.commit('samba4');
				if (enabled())
					service(true);
				apply_dlna();
				return { ok: true, shares: shares() };
			}
		},
		set_dlna: {
			args: { enabled: false },
			call: function(req) {
				const c = cursor();
				c.set('milkflint', 'usb', 'usb');
				c.set('milkflint', 'usb', 'dlna', req.args.enabled ? '1' : '0');
				c.commit('milkflint');
				const running = apply_dlna();
				return { dlna: dlna_on(), ready: running };
			}
		}
	}
};
