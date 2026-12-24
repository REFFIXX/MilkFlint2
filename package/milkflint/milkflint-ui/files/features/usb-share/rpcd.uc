// USB disks, Samba shares, and MiniDLNA. Samba and NFS stay off until
// milkflint.usb.sharing is 1. MiniDLNA stays off until milkflint.usb.dlna
// is 1 and there is a folder under /mnt/. The two switches are independent.
'use strict';

import { cursor } from 'uci';
import { lsdir, lstat, popen, readfile, readlink, realpath, rmdir, stat, writefile } from 'fs';

function sh(cmd) {
	const p = popen(cmd, 'r');
	if (!p)
		return '';
	const v = p.read('all') ?? '';
	p.close();
	return v;
}

function blkid_field(dev, field) {
	if (!match(dev, /^sd[a-z]+[0-9]*$/))
		return '';
	return trim(sh('blkid -o value -s ' + field + ' /dev/' + dev + ' 2>/dev/null'));
}

function usb_disk(name) {
	if (!match(name, /^sd[a-z]+$/))
		return false;
	if (readfile(`/sys/block/${name}/size`) == null)
		return false;
	return trim(readfile(`/sys/block/${name}/removable`) ?? '') == '1' ||
		index(readlink(`/sys/block/${name}`) ?? '', '/usb') >= 0;
}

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
			const fstype = blkid_field(part, 'TYPE');
			push(parts, {
				name: part,
				bytes: psize,
				mount: mount_of(part),
				fstype: fstype,
				label: blkid_field(part, 'LABEL'),
				ready: fstype == '' ? 'unreadable' : 'ready',
			});
		}
		push(out, { name, bytes: size, parts, blank: length(parts) == 0 });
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
		const users = [];
		for (let name in split(s.users ?? '', ' ')) {
			if (name != '')
				push(users, name);
		}
		push(out, {
			section: s['.name'] ?? '',
			name: s.name ?? '',
			path: s.path ?? '',
			readOnly: s.read_only != 'no',
			guest: s.guest_ok == 'yes',
			users: users,
			kind: s.timemachine == '1' ? 'timemachine' : 'share',
		});
	});
	return out;
}

function accounts() {
	const out = [];
	for (let line in split(readfile('/etc/samba/smbpasswd') ?? '', '\n')) {
		const name = split(line, ':')[0] ?? '';
		if (match(name, /^[a-z_][a-z0-9_-]{0,31}$/))
			push(out, { name: name });
	}
	return out;
}

function reserved_account(name) {
	return name == 'root' || name == 'daemon' || name == 'admin' || name == 'nobody' ||
		name == 'ftp' || name == 'network' || name == 'dnsmasq' || name == 'ntp' || name == 'ubus';
}

function unix_user_exists(name) {
	for (let line in split(readfile('/etc/passwd') ?? '', '\n')) {
		if (split(line, ':')[0] == name)
			return true;
	}
	return false;
}

function next_uid() {
	let max = 1000;
	for (let line in split(readfile('/etc/passwd') ?? '', '\n')) {
		const uid = +(split(line, ':')[2] ?? '0');
		if (uid >= max)
			max = uid + 1;
	}
	return max;
}

function ensure_unix_user(name) {
	if (unix_user_exists(name))
		return true;
	const uid = next_uid();
	let passwd = readfile('/etc/passwd');
	let group = readfile('/etc/group');
	if (passwd == null || group == null)
		return false;
	if (passwd != '' && substr(passwd, length(passwd) - 1, 1) != '\n')
		passwd += '\n';
	if (group != '' && substr(group, length(group) - 1, 1) != '\n')
		group += '\n';
	if (writefile('/etc/passwd', passwd + name + ':x:' + uid + ':' + uid + ':Share user:/mnt:/bin/false\n') == null)
		return false;
	if (writefile('/etc/group', group + name + ':x:' + uid + ':\n') == null)
		return false;
	return unix_user_exists(name);
}

function set_smb_password(name, password) {
	const p = popen('smbpasswd -a -s ' + name, 'w');
	if (!p)
		return false;
	p.write(password + '\n' + password + '\n');
	return p.close() == 0;
}

function format_status() {
	const raw = trim(readfile('/tmp/milkflint-usb-format.status') ?? '');
	if (raw == '')
		return { state: 'idle', message: '', mount: '' };
	try {
		const obj = json(raw);
		if (type(obj) == 'object')
			return {
				state: type(obj.state) == 'string' ? obj.state : 'idle',
				message: type(obj.message) == 'string' ? obj.message : '',
				mount: type(obj.mount) == 'string' ? obj.mount : '',
			};
	} catch (e) {
	}
	return { state: 'idle', message: '', mount: '' };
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
	const chosen = cursor().get('milkflint', 'usb', 'dlna_path') ?? '';
	if (safe_media(chosen))
		return [ chosen ];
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
				return {
					enabled: enabled(),
					dlna: dlna_on(),
					folders: length(media_dirs()) > 0,
					disks: disks(),
					shares: shares(),
					accounts: accounts(),
					dlna_path: cursor().get('milkflint', 'usb', 'dlna_path') ?? '',
					format: format_status(),
				};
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
			args: { section: '', name: '', path: '', readOnly: true, guest: true, remove: false, users: '', kind: 'share' },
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
					if (type(req.args.readOnly) != 'bool' || type(req.args.guest) != 'bool')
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
					const tm = req.args.kind == 'timemachine';
					const users = [];
					for (let user in split(req.args.users ?? '', ' ')) {
						if (match(user, /^[a-z_][a-z0-9_-]{0,31}$/) && !reserved_account(user))
							push(users, user);
					}
					if (tm && length(users) == 0)
						return { ok: false };
					if (tm) {
						const part = match(path, /^\/mnt\/(sd[a-z]+[0-9]+)/);
						if (!part || blkid_field(part[1], 'TYPE') != 'ext4')
							return { ok: false };
					}
					c.set('samba4', section, 'sambashare');
					c.set('samba4', section, 'name', name);
					c.set('samba4', section, 'path', path);
					c.set('samba4', section, 'read_only', tm ? 'no' : (req.args.readOnly ? 'yes' : 'no'));
					c.set('samba4', section, 'guest_ok', tm ? 'no' : (req.args.guest ? 'yes' : 'no'));
					c.set('samba4', section, 'create_mask', '0664');
					c.set('samba4', section, 'dir_mask', '0775');
					if (length(users)) {
						c.set('samba4', section, 'users', join(' ', users));
						c.set('samba4', section, 'write_list', join(' ', users));
					} else {
						c.delete('samba4', section, 'users');
						c.delete('samba4', section, 'write_list');
					}
					if (tm) {
						c.set('samba4', section, 'timemachine', '1');
						c.foreach('samba4', 'samba', function(s) {
							c.set('samba4', s['.name'], 'macos', '1');
						});
					} else {
						c.delete('samba4', section, 'timemachine');
					}
				}
				c.commit('samba4');
				if (enabled())
					service(true);
				apply_dlna();
				return { ok: true, shares: shares() };
			}
		},
		set_dlna: {
			args: { enabled: false, path: '' },
			call: function(req) {
				if (type(req.args.enabled) != 'bool')
					return { dlna: dlna_on(), ready: false, error: 'enabled' };
				const c = cursor();
				c.set('milkflint', 'usb', 'usb');
				c.set('milkflint', 'usb', 'dlna', req.args.enabled ? '1' : '0');
				if (req.args.path == '')
					c.delete('milkflint', 'usb', 'dlna_path');
				else if (safe_path(req.args.path))
					c.set('milkflint', 'usb', 'dlna_path', req.args.path);
				c.commit('milkflint');
				const running = apply_dlna();
				return { dlna: dlna_on(), ready: running };
			}
		},
		folders: {
			args: { path: '' },
			call: function(req) {
				const path = req.args.path;
				const out = [];
				if (!safe_path(path))
					return { folders: out };
				for (let name in lsdir(path) ?? []) {
					if (name == '.' || name == '..' || index(name, '/') >= 0 || index(name, '\\') >= 0)
						continue;
					const st = lstat(path + '/' + name);
					if (st?.type != 'directory')
						continue;
					push(out, name);
				}
				return { folders: out };
			}
		},
		format_status: {
			call: function() {
				return format_status();
			}
		},
		format: {
			args: { dev: '', fs: 'ext4', confirm: '' },
			call: function(req) {
				const dev = req.args.dev;
				const fs = req.args.fs;
				if (!usb_disk(dev) || req.args.confirm != dev)
					return { ok: false, error: 'confirm' };
				if (fs != 'ext4' && fs != 'exfat')
					return { ok: false, error: 'fs' };
				if (format_status().state == 'running')
					return { ok: false, error: 'busy' };
				const gpt = fs == 'ext4' ? '0FC63DAF-8483-4772-8E79-3D69D8477DE4' : 'EBD0A0A2-B9E5-4433-87C0-68B6B72699C7';
				const mkfs = fs == 'ext4' ? 'mkfs.ext4 -F -L DATA' : 'mkfs.exfat -L DATA';
				const sharing = enabled() ? '1' : '0';
				const dlna = dlna_on() ? '1' : '0';
				writefile('/tmp/milkflint-usb-format.status', '{"state":"running","message":"Formatting","mount":""}\n');
				const script = '/tmp/milkflint-usb-format.sh';
				writefile(script,
					'#!/bin/sh\n' +
					'status=/tmp/milkflint-usb-format.status\n' +
					'fail() { printf \'{"state":"error","message":"%s","mount":""}\\n\' "$1" > "$status"; ' +
					(sharing == '1' ? '/etc/init.d/samba4 restart >/dev/null 2>&1; /etc/init.d/nfsd restart >/dev/null 2>&1; /etc/init.d/wsdd2 restart >/dev/null 2>&1; ' : '') +
					(dlna == '1' ? '/etc/init.d/minidlna restart >/dev/null 2>&1; ' : '') +
					'exit 1; }\n' +
					'/etc/init.d/minidlna stop >/dev/null 2>&1\n' +
					'/etc/init.d/wsdd2 stop >/dev/null 2>&1\n' +
					'/etc/init.d/samba4 stop >/dev/null 2>&1\n' +
					'/etc/init.d/nfsd stop >/dev/null 2>&1\n' +
					'for part in /sys/block/' + dev + '/' + dev + '[0-9]*; do\n' +
					'  [ -e "$part" ] || continue\n' +
					'  name=${part##*/}\n' +
					'  umount "/dev/$name" >/dev/null 2>&1 || umount "/mnt/$name" >/dev/null 2>&1 || true\n' +
					'done\n' +
					'printf "label: gpt\\n, , ' + gpt + '\\n" > /tmp/milkflint-usb-' + dev + '.sfdisk\n' +
					'sfdisk --wipe always --wipe-partitions always /dev/' + dev + ' < /tmp/milkflint-usb-' + dev + '.sfdisk >/dev/null 2>&1 || fail partition\n' +
					'rm -f /tmp/milkflint-usb-' + dev + '.sfdisk\n' +
					'blockdev --rereadpt /dev/' + dev + ' >/dev/null 2>&1 || true\n' +
					'i=0; while [ ! -b /dev/' + dev + '1 ] && [ "$i" -lt 20 ]; do i=$((i+1)); sleep 1; done\n' +
					'[ -b /dev/' + dev + '1 ] || fail partition\n' +
					mkfs + ' /dev/' + dev + '1 >/dev/null 2>&1 || fail format\n' +
					'mkdir -p /mnt/' + dev + '1\n' +
					'mount /dev/' + dev + '1 /mnt/' + dev + '1 >/dev/null 2>&1 || fail mount\n' +
					(sharing == '1' ? '/etc/init.d/samba4 restart >/dev/null 2>&1; /etc/init.d/nfsd restart >/dev/null 2>&1; /etc/init.d/wsdd2 restart >/dev/null 2>&1\n' : '') +
					(dlna == '1' ? '/etc/init.d/minidlna restart >/dev/null 2>&1\n' : '') +
					'printf \'{"state":"complete","message":"Formatted","mount":"/mnt/' + dev + '1"}\\n\' > "$status"\n'
				);
				system('chmod 700 /tmp/milkflint-usb-format.sh; /tmp/milkflint-usb-format.sh >/tmp/milkflint-usb-format.out 2>&1 &');
				return { ok: true, started: true };
			}
		},
		save_account: {
			args: { name: '', password: '' },
			call: function(req) {
				const name = req.args.name;
				const password = req.args.password;
				if (type(name) != 'string' || !match(name, /^[a-z_][a-z0-9_-]{0,31}$/) || reserved_account(name))
					return { ok: false };
				if (type(password) != 'string' || length(password) < 8 || index(password, '\n') >= 0 || index(password, '\r') >= 0)
					return { ok: false };
				if (!ensure_unix_user(name) || !set_smb_password(name, password))
					return { ok: false };
				return { ok: true, accounts: accounts() };
			}
		},
		delete_account: {
			args: { name: '' },
			call: function(req) {
				const name = req.args.name;
				if (type(name) != 'string' || !match(name, /^[a-z_][a-z0-9_-]{0,31}$/) || reserved_account(name))
					return { ok: false };
				system('smbpasswd -x ' + name + ' >/dev/null 2>&1');
				return { ok: true, accounts: accounts() };
			}
		}
	}
};
