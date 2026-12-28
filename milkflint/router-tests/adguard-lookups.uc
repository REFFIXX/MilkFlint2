// The live log of the AdGuard Home page (features/adguardhome/bin/adguard-lookups.uc), against a
// stand-in for AdGuard Home that writes down what it was asked:
//   ucode milkflint/router-tests/adguard-lookups.uc      (run-plugins.sh runs it)
'use strict';

import { mkdir, readfile, unlink, writefile } from 'fs';
import * as socket from 'socket';
import { cursor } from 'uci';
import { lookups } from '/usr/libexec/milkflint/adguard-lookups.uc';

const ASKED = '/tmp/asked', MODE = '/tmp/agh-mode';

if (ARGV[0] == 'server') {
	const s = socket.listen('127.0.0.1', 3000, { socktype: socket.SOCK_STREAM }, 8, true);
	while (true) {
		const c = s.accept();
		if (!c)
			continue;
		let req = '';
		while (index(req, '\r\n\r\n') < 0) {
			const more = c.recv(4096);
			if (!length(more))
				break;
			req += more;
		}
		const path = split(req, ' ')[1] ?? '';
		let head = '', body = '';
		if (path == '/control/login')
			head = 'Set-Cookie: agh_session=0123456789abcdef0123456789abcdef; Path=/\r\n';
		else {
			writefile(ASKED, path);
			const mode = trim(readfile(MODE) ?? '');
			if (index(path, '/control/querylog/config') == 0)
				body = sprintf('%J', { enabled: mode != 'off' });
			else if (mode == 'broken')
				body = 'milk';
			else
				body = sprintf('%J', { data: mode in [ 'off', 'empty' ] ? [] : [
					{ time: '2026-12-28T01:15:41.5+01:00', question: { name: 'ads.example', type: 'A', class: 'IN' }, client: '192.168.1.20', client_info: { name: 'phone' }, reason: 'FilteredBlackList', rules: [ { text: '||ads.example^', filter_list_id: 1 } ], status: 'NOERROR', answer: [ { type: 'A', value: '0.0.0.0', ttl: 10 } ], elapsedMs: '0.12' },
					{ time: '2026-12-28T01:15:40+01:00', question: { name: 'mail.example', type: 'MX' }, client: '192.168.1.20', reason: 'NotFilteredNotFound', status: 'NOERROR', answer: [ { type: 'MX', value: { value: 'mx.example', preference: 10 } } ], elapsedMs: '12.5', cached: true },
					{ time: '2026-12-28T01:15:39+01:00', question: { name: 'xn--mlk-9na.example', unicode_name: 'mælk.example', type: 'A' }, client: '192.168.1.21', reason: 'NotFilteredWhiteList', rule: '@@||x^' },
					{ },
				] });
		}
		c.send(`HTTP/1.0 200 OK\r\n${head}\r\n${body}`);
		c.close();
	}
}

const agh = '/etc/milkflint/adguardhome.key';
mkdir('/etc/milkflint', 0o700);
mkdir('/var/run/milkflint', 0o700);
const key = readfile(agh);
writefile(agh, 'test-only\n');
const c = cursor();
const lan = c.get('network', 'lan', 'ipaddr');
if (c.get('network', 'lan') == null) {
	if (readfile('/etc/config/network') == null)
		writefile('/etc/config/network', '');
	c.set('network', 'lan', 'interface');
}
c.set('network', 'lan', 'ipaddr', '127.0.0.1');
c.commit('network');
system(`ucode /tests/adguard-lookups.uc server >/tmp/agh-server.log 2>&1 & echo $! >/tmp/agh-server.pid`);
sleep(1000);

let failed = false;
function check(what, ok) {
	print(ok ? 'ok' : 'not ok', ` - ${what}\n`);
	failed = failed || !ok;
}
const asked = () => readfile(ASKED);

let r = lookups('', false);
check('it signs in and reads the newest ones', length(r.items) == 4 && asked() == '/control/querylog?limit=100&search=&response_status=all');
const ad = r.items[0], mail = r.items[1], cheese = r.items[2];
check('a blocked one, with its rule', ad.name == 'ads.example' && ad.blocked && ad.rule == '||ads.example^' && ad.client_name == 'phone' && ad.ms == 0.12);
check('an answer that is an object', mail.answer == 'mx.example' && mail.cached && !mail.blocked && mail.ms == 12.5);
check('a name in its own letters, and the rule that lets it through', cheese.name == 'mælk.example' && !cheese.blocked && cheese.rule == '@@||x^');
check('one with nothing in it breaks nothing', r.items[3].name == '' && r.items[3].ms == 0);
r = lookups('', true);
check('only what was blocked', length(r.items) == 1 && index(asked(), 'response_status=filtered') > 0);
lookups('a&limit=9 æ"/?#%', false);
check('a search stays a search', asked() == '/control/querylog?limit=100&search=a%26limit%3D9%20%C3%A6%22%2F%3F%23%25&response_status=all');
unlink(ASKED);
check('no second line in it', lookups("a\r\nHost: b", false).error == 'search' && asked() == null);
check('nor a very long one, and no list', lookups(sprintf('%0121d', 0), false).error == 'search' && lookups([ 'x' ], false).items != null);
writefile(MODE, 'empty');
check('an empty log', length(lookups('', false).items) == 0 && !lookups('', false).off);
writefile(MODE, 'off');
check('a log that is turned off is said', lookups('', false).off == true);
writefile(MODE, 'broken');
check('an answer that is no log', lookups('', false).error == 'log');
system('kill $(cat /tmp/agh-server.pid)');
sleep(300);
check('nobody answers', lookups('', false).error == 'log');

if (key == null)
	unlink(agh);
else
	writefile(agh, key);
if (lan == null)
	c.delete('network', 'lan', 'ipaddr');
else
	c.set('network', 'lan', 'ipaddr', lan);
c.commit('network');
for (let f in [ ASKED, MODE, '/tmp/agh-server.pid', '/var/run/milkflint/adguardhome.cookie' ])
	unlink(f);
exit(failed ? 1 : 0);
