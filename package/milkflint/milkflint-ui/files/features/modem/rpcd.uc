// rpcd plugin for "modem": the USB modems and tethered phones that are
// connected now. It only reads sysfs. The pages write network, firewall, and
// mwan3 through uci, as for every other connection.
'use strict';

import { chmod, glob, lsdir, mkdir, readfile, readlink, stat } from 'fs';
import { cursor } from 'uci';

const NET = '/sys/class/net';
const USB = '/sys/bus/usb/devices';

// Kernel driver -> how the connection is made. Phones, and modems that are a
// router themselves, answer DHCP. The others have to be dialled first.
const DRIVERS = {
	cdc_ether: 'dhcp',
	rndis_host: 'dhcp',
	cdc_ncm: 'dhcp',
	ipheth: 'dhcp',
	qmi_wwan: 'qmi',
	cdc_mbim: 'mbim',
};

function text(path) {
	return trim(readfile(path) ?? '');
}

function basename(path) {
	return path ? pop(split(path, '/')) : '';
}

function devices() {
	const out = [];
	for (let netdev in sort(lsdir(NET) ?? [])) {
		const dev = `${NET}/${netdev}/device`;
		const proto = DRIVERS[basename(readlink(`${dev}/driver`))];
		if (!proto)
			continue;
		// `device` is a link to the USB interface; its parent is the USB device.
		let control = '';
		for (let name in lsdir(`${dev}/usbmisc`) ?? [])
			if (match(name, /^cdc-wdm[0-9]+$/s))
				control = `/dev/${name}`;
		push(out, {
			netdev,
			proto,
			control,
			maker: text(`${dev}/../manufacturer`),
			product: text(`${dev}/../product`),
			usb_id: `${text(`${dev}/../idVendor`)}:${text(`${dev}/../idProduct`)}`,
		});
	}
	return out;
}

function iphone() {
	for (let name in lsdir(USB) ?? [])
		if (text(`${USB}/${name}/idVendor`) == '05ac' && match(text(`${USB}/${name}/product`), /iPhone/))
			return true;
	return false;
}

// An iPhone gives its hotspot only to a computer that it trusts. usbmuxd does that pairing. It runs
// from the moment someone wants to use an iPhone, and not before (uci-defaults).
const PAIRING = '/etc/init.d/usbmuxd';

function pairing() {
	if (!stat(PAIRING) || !length(glob('/lib/modules/*/ipheth.ko')))
		return 'missing';
	return length(glob('/etc/rc.d/S*usbmuxd')) ? 'on' : 'off';
}

function set_pairing(on) {
	const c = cursor();
	c.set('milkflint', 'modem', 'modem');
	c.set('milkflint', 'modem', 'iphone', on ? '1' : '0');
	if (!c.commit('milkflint'))
		return false;
	// the keys of the trust
	mkdir('/etc/lockdown', 0o700);
	chmod('/etc/lockdown', 0o700);
	return system(on ? `${PAIRING} enable && ${PAIRING} start` : `${PAIRING} stop; ${PAIRING} disable`) == 0;
}

return {
	'milkflint.modem': {
		status: {
			call: function() {
				return {
					devices: devices(),
					iphone: iphone(),
					pairing: pairing(),
					dialers: {
						qmi: stat('/lib/netifd/proto/qmi.sh') != null,
						mbim: stat('/lib/netifd/proto/mbim.sh') != null,
					},
				};
			}
		},
		iphone: {
			args: { on: false },
			call: function(req) {
				if (pairing() == 'missing')
					return { ok: false, error: 'This router has no support for an iPhone.' };
				return set_pairing(req.args.on == true) ? { ok: true } : { ok: false, error: 'The pairing service did not start.' };
			}
		}
	}
};
