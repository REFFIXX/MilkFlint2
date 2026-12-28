// The files that a person wants in backups and upgrades (features/backup-reset/bin/own-files.uc):
//   ucode milkflint/router-tests/own-files.uc      (run-plugins.sh runs it)
'use strict';

import { popen, readfile, writefile } from 'fs';
import { edited, own_files, save_own_files, wrong } from '/usr/libexec/milkflint/own-files.uc';

let failed = false;
function check(what, ok) {
	print(ok ? 'ok' : 'not ok', ` - ${what}\n`);
	failed = failed || !ok;
}

for (let p in [ '/root', '/root/', '/root/my-scripts', '/etc/ssh/sshd_config.d/ssh_keys.conf', '/root/*.sh', '/srv/a+b@1' ])
	check(`${p} can be kept`, wrong(p) == null);
for (let p in [ '', '/', '//', 'root', '../etc', null, 7, [], {} ])
	check(`${sprintf('%J', p)} is no whole path`, wrong(p) == 'absolute');
for (let p in [ '/root/a b', '/root/$(reboot)', '/root/`id`', '/root;reboot', "/root\n/etc", '/root/"x"', "/root/'x'", '/root/a|b', '/root/a>b', '/root/(x)', '/root/å' ])
	check(`${sprintf('%J', p)} is not for a shell`, wrong(p) == 'letters');
for (let p in [ '/tmp', '/tmp/x', '/proc/1', '/overlay/upper', '/root/../tmp', '/root/..', '/var/log', '/mnt/usb' ])
	check(`${p} is not here to keep`, wrong(p) == 'here');
check('/tmpfiles is another folder', wrong('/tmpfiles') == null);

const text = "## This file contains files and directories\n## that should be preserved\n\n# /etc/example.conf\n/etc/old\n/root/mine\n";
check('comments stay', edited(text, [ '/root/mine', '/root/new' ]) == "## This file contains files and directories\n## that should be preserved\n\n# /etc/example.conf\n/root/mine\n/root/new\n");
check('an empty list', edited(null, [ '/root/new' ]) == "/root/new\n" && edited("/root/new\n", []) == "\n");

const LIST = '/etc/sysupgrade.conf';
const before = readfile(LIST);
writefile(LIST, text);
system("mkdir -p /root/mine; echo milk > /root/mine/note");
const saved = save_own_files([ '/root/mine', '/root/not-there' ]);
check('it saves', length(saved.files) == 2 && saved.files[0].kb > 0 && saved.files[1].kb == null);
check('a wrong path changes nothing', save_own_files([ '/root/mine', '/root/a b' ]).error == 'letters' && length(own_files()) == 2);
writefile(LIST, "/by hand\n/root/mine\n");
check('a line from somewhere else stays', save_own_files([ '/by hand', '/root/mine' ]).files?.[0]?.path == '/by hand' && own_files()[0].kb == null);
// what OpenWrt itself takes along
const p = popen('/sbin/sysupgrade -l 2>/dev/null');
const kept = p?.read('all') ?? '';
p?.close();
check('OpenWrt keeps it', index(kept, "/root/mine/note\n") >= 0);
if (before == null)
	system(`rm ${LIST}`);
else
	writefile(LIST, before);
system('rm -r /root/mine');
exit(failed ? 1 : 0);
