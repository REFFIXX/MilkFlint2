// Runs in OpenWrt, from run-plugins.sh. The page and the service of Device
// Control change the same list of pauses at the same time: each pause of the
// page has to be saved, and none may be lost to the service, which takes the
// ended ones out.
'use strict';
import { access, popen, readfile, unlink, writefile } from 'fs';
import * as dc from '/usr/libexec/milkflint/device-control.uc';

const ROUNDS = 150;
const STOP = '/tmp/pause-race-stop', FAILED = '/tmp/pause-race-failed';
unlink(STOP);
unlink(FAILED);
dc.save_state({ paused: {}, extra: {} });

// the service's part, as its tick does it: with something to take out each time
const service = `
import { access, writefile } from "fs";
import * as dc from "/usr/libexec/milkflint/device-control.uc";
while (!access("${STOP}"))
	dc.locked(() => {
		const st = dc.load_state(time());
		if (!dc.save_state(st))
			writefile("${FAILED}", "x");
	});
`;
writefile('/tmp/pause-race-service.uc', service);
const p = popen('ucode /tmp/pause-race-service.uc 2>&1', 'r');

let refused = 0, lost = 0;
for (let i = 0; i < ROUNDS; i++) {
	const mac = sprintf('02:00:00:00:00:%02x', i % 200);
	const q = popen(`ubus call milkflint.devicecontrol pause '{"macs":["${mac}"],"until":0}' 2>&1`, 'r');
	const answer = q.read('all');
	q.close();
	if (index(answer, '"ok": true') < 0)
		refused++;
	else if (dc.load_state(time()).paused[mac] == null)
		lost++;
}
writefile(STOP, '');
const said = trim(p.read('all') ?? '');
p.close();
const kept = length(keys(dc.load_state(time()).paused));
unlink(dc.STATE);
if (refused || lost || kept != ROUNDS || access(FAILED) || said != '') {
	print(`not ok - pauses while the service writes: ${refused} refused, ${lost} lost at once, ${kept} of ${ROUNDS} kept ${said}\n`);
	exit(1);
}
print(`ok - ${ROUNDS} pauses while the service writes: all saved, none lost\n`);
