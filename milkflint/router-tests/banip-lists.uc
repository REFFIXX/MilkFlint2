// banIP after a run that was cut off (banip/bin/banip.uc half_loaded, banip-action): its table is
// there, and not all of its lists. The nft here is a small one of our own. Run by run-plugins.sh.
'use strict';

import { access, chmod, mkdir, unlink, writefile } from 'fs';
import { half_loaded } from '/usr/libexec/milkflint/banip.uc';

const DIR = '/tmp/banip-test';
let bad = 0;
function check(ok, what) {
	print(ok ? 'ok' : 'not ok', ' - ', what, '\n');
	bad += ok ? 0 : 1;
}
function has(...names) {
	system(`rm -rf ${DIR}/has; mkdir -p ${DIR}/has`);
	for (let n in names)
		writefile(`${DIR}/has/${n}`, '');
}

mkdir(DIR);
mkdir('/var/run/banIP');
// "nft -t list set inet banIP NAME": the last word is what it asks for
writefile(`${DIR}/nft`, `#!/bin/sh\nfor last; do :; done\n[ -e ${DIR}/has/$last ]\n`);
chmod(`${DIR}/nft`, 0o755);
system(`cp ${DIR}/nft /usr/sbin/nft`);

has();
check(!half_loaded(), 'banIP is off: nothing is missing');
has('_reject', 'allowlist.v4', 'blocklist.v4');
check(!half_loaded(), 'all lists are there');
has('_reject', 'allowlist.v4');
check(half_loaded(), 'a run that was cut off before the blocklist is seen');
has('_reject');
check(half_loaded(), 'and one before its first list');
writefile('/var/run/banIP/banIP.pid', '1\n');
check(!half_loaded(), 'a run that is under way is left alone');
writefile('/var/run/banIP/banIP.pid', '999999\n');
check(half_loaded(), 'one that died is not');
unlink('/var/run/banIP/banIP.pid');

// the start of the page: it repairs, and does nothing when all is there
writefile('/etc/init.d/banip', `#!/bin/sh\necho "$1" >> ${DIR}/ran\n`);
chmod('/etc/init.d/banip', 0o755);
system('touch /etc/config/banip; uci set banip.global=banip; uci set banip.global.ban_enabled=1; uci commit banip');
const start = () => {
	unlink(`${DIR}/ran`);
	system('/usr/libexec/milkflint/banip-action start');
	return access(`${DIR}/ran`) == true;
};
check(start(), 'a start repairs it');
has('_reject', 'allowlist.v4', 'blocklist.v4');
check(!start(), 'and downloads nothing when all is there');

system(`rm -rf ${DIR} /etc/init.d/banip /usr/sbin/nft`);
exit(bad ? 1 : 0);
