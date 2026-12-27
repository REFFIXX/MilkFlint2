// Settings and a test delivery for the alerts to a phone (ntfy). The watch service sends them.
'use strict';

import * as notify from '/usr/libexec/milkflint/notifications.uc';

function origin_of(url) {
	if (type(url) != 'string')
		return null;
	const m = match(trim(url), /^(https?):\/\/([A-Za-z0-9.-]+)(:([0-9]+))?(\/|$)/i);
	if (!m)
		return null;
	const scheme = lc(m[1]);
	const host = lc(m[2]);
	const port = (m[4] != null && m[4] != '') ? int(m[4]) : (scheme == 'https' ? 443 : 80);
	if (port < 1 || port > 65535)
		return null;
	return `${scheme}://${host}:${port}`;
}

return {
	'milkflint.notifications': {
		get: {
			call: function() {
				const c = notify.load();
				const out = { enabled: !!c.enabled, server: c.server, topic: c.topic, token_set: !!c.token };
				for (let alert in notify.ALERTS)
					out[alert] = !!c[alert];
				return out;
			}
		},
		set: {
			args: { enabled: false, server: '', topic: '', token: '', token_set: false,
				new_device: false, interface_down: false, internet_down: false, firmware: false, attack: false, weekly: false, public_address: false },
			call: function(req) {
				const a = req.args, c = notify.load();
				if (type(a.enabled) != 'bool' || type(a.server) != 'string' || type(a.topic) != 'string' ||
				    length(filter(keys(notify.ALERTS), (alert) => type(a[alert]) != 'bool')))
					return { error: 'invalid settings' };
				if (a.token_set) {
					if (type(a.token) != 'string' || match(a.token, /[\r\n]/))
						return { error: 'Access token contains an invalid line break.' };
					c.token = a.token;
				}
				c.enabled = a.enabled; c.server = trim(a.server); c.topic = trim(a.topic);
				for (let alert in notify.ALERTS)
					c[alert] = a[alert];
				if (c.enabled && !notify.valid(c))
					return { error: 'Enter a valid server URL, topic, and token without line breaks.' };
				if (!notify.save(c))
					return { error: 'Could not save notification settings.' };
				return { saved: true, token_set: !!c.token };
			}
		},
		test: {
			args: { server: '', topic: '', token: '', token_set: false },
			call: function(req) {
				const a = req?.args ?? {}, c = notify.load();
				const saved_origin = origin_of(c.server);
				const req_server = (type(a.server) == 'string' && trim(a.server) != '') ? trim(a.server) : c.server;
				const req_origin = origin_of(req_server);
				if (req_server != c.server)
					c.server = req_server;
				if (type(a.topic) == 'string' && trim(a.topic) != '')
					c.topic = trim(a.topic);
				if (a.token_set == true) {
					if (type(a.token) != 'string' || match(a.token, /[\r\n]/))
						return { error: 'Access token contains an invalid line break.' };
					c.token = a.token;
				} else if (c.token && (saved_origin == null || req_origin == null || req_origin != saved_origin)) {
					return { error: 'Enter an access token for the new server URL before sending a test.' };
				}
				if (!notify.valid(c) || !match(c.topic, /^[A-Za-z0-9_-]{1,128}$/s))
					return { error: 'Enter a valid server URL and topic first.' };
				return notify.publish(c, 'MilkFlint notification test', 'Your ntfy connection is working.')
					? { sent: true } : { error: 'ntfy could not be reached. Check the URL, topic, token, and router DNS.' };
			}
		}
	}
};
