// Runs in OpenWrt, from run-plugins.sh: the history of changes. Each step says
// what changed and never what a password is, and going back gives exactly the
// files of that time, also when LuCI or a terminal made a change in between.
'use strict';
import { access, lsdir, open, readfile, stat, unlink, writefile } from 'fs';
import { cursor } from 'uci';
import * as h from '/usr/libexec/milkflint/history.uc';
import * as undo from '/usr/libexec/milkflint/undo.uc';

let failed = 0;
function is(what, now, want) {
	if (sprintf('%J', now) == sprintf('%J', want))
		return;
	printf('not ok - history: %s: %J and not %J\n', what, now, want);
	failed++;
}
const DIR = '/etc/milkflint/history';
const file = (n) => readfile(`/etc/config/${n}`);
function set(config, section, option, value) {
	const c = cursor();
	if (option == null)
		value == null ? c.delete(config, section) : c.set(config, section, value);
	else
		value == null ? c.delete(config, section, option) : c.set(config, section, option, value);
	c.commit(config);
}
const all = () => {
	const o = {};
	for (let n in lsdir('/etc/config'))
		o[n] = file(n);
	return o;
};

writefile('/etc/config/histtest', "config thing 'a'\n\toption color 'red'\n\toption key 'old-password'\n\tlist dns '1.1.1.1'\n\nconfig rule\n\toption name 'First'\n\nconfig rule\n\toption name 'Second'\n");
h.clear();
is('nothing at first', length(h.steps()), 0);
is('a save that changed nothing is no step', h.note('dns'), null);
const start = all();

set('histtest', 'a', 'color', 'blue');
set('histtest', 'a', 'key', 'new-password');
const one = h.note('dns');
is('the page of a step', [ one.page, one.configs ], [ 'dns', [ 'histtest' ] ]);
const c1 = h.changes(one.id);
is('what changed', filter(c1[0].options, (o) => !o.secret), [ { name: 'color', from: 'red', to: 'blue', secret: false } ]);
is('a password is not shown', filter(c1[0].options, (o) => o.secret), [ { name: 'key', from: null, to: null, secret: true } ]);
is('and nowhere in the answer', match(sprintf('%J', c1), /password/), null);
const middle = all();

// a rule in the middle goes: the other one keeps its name
set('histtest', '@rule[0]', null, null);
set('histtest', 'a', 'dns', [ '1.1.1.1', '9.9.9.9' ]);
const two = h.note('firewall');
const c2 = h.changes(two.id);
is('a rule went', map(filter(c2, (r) => r.kind == 'removed'), (r) => r.section), [ 'rule: First' ]);
is('the other rule did not change', length(filter(c2, (r) => r.section == 'rule: Second')), 0);
is('a list', filter(c2, (r) => r.section == 'a')[0].options, [ { name: 'dns', from: '1.1.1.1', to: '1.1.1.1, 9.9.9.9', secret: false } ]);
is('an older step still says what it did', h.changes(one.id), c1);

// a new file, by a terminal, and an address with a password in it
writefile('/etc/config/histnew', "config x 'x'\n\toption url 'https://me:hunter2@example.com/'\n");
let r = h.go_back(two.id);
is('back before the second step', [ r.ok, sort(r.configs) ], [ true, [ 'histnew', 'histtest' ] ]);
is('exactly the files of that time', all(), middle);
is('a copy for undo', undo.left() > 0, true);
const s = h.steps();
is('the change of the terminal and the way back are steps too', map(s, (x) => x.page), [ 'dns', 'firewall', '', 'history' ]);
is('no password of an address', match(sprintf('%J', h.changes(s[2].id)), /hunter2/), null);

// going back is a step, so it can be taken back
r = h.go_back(s[3].id);
is('forward again', match(file('histnew') ?? '', /hunter2/) != null, true);
undo.clear();
r = h.go_back(one.id);
is('back to the start', all(), start);

// nobody confirmed: undo gives back what was there
const now = file('histtest');
is('undo', length(undo.undo()) > 0, true);
is('undo changed it', file('histtest') == now, false);
undo.clear();

// The timer that undoes it runs until then. It must not keep the history busy, and when
// nobody confirms, it has to undo the way back: that is when a person is locked out.
h.note('');
set('histtest', 'a', 'color', 'black');
const last = h.note('dns'), black = file('histtest');
is('back once more', h.go_back(last.id).ok, true);
is('it went back', file('histtest') == black, false);
const before_note = clock(true)[0];
h.note('');
is('the history is free while the timer runs', clock(true)[0] - before_note < 3, true);
const wait = undo.load();
wait.until = 0;
writefile('/etc/milkflint/undo/state.json', sprintf('%J', wait));
for (let i = 0; i < 100 && (file('histtest') != black || h.steps()[-1].page != 'undo'); i++)
	sleep(100);
is('the timer undid it by itself', file('histtest') == black, true);
is('and that is a step too', h.steps()[-1].page, 'undo');

// somebody else has the lock and never lets go: an answer, and not a page that waits for ever
const other = open('/tmp/milkflint-history.lock', 'w');
other.lock('x');
is('busy', h.go_back(last.id).error != null, true);
is('a save goes on without it', h.note('dns'), null);
other.lock('u');
other.close();

// what survives a power cut between the two writes is not a second truth
h.note('');
const n = length(h.steps());
set('histtest', 'a', 'color', 'green');
h.note('wifi');
writefile(`${DIR}/last/histtest`, 'config broken');
is('a step that was cut off is found again', h.note('') != null, true);
writefile(`${DIR}/steps.json`, '{ "cut');
is('a damaged list is an empty one', h.steps(), []);
h.note('');
set('histtest', 'a', 'color', 'pink');
is('and it goes on', h.note('dns') != null, true);

// limits
h.clear();
for (let i = 0; i < 75; i++) {
	set('histtest', 'a', 'color', `c${i}`);
	h.note('dns');
}
is('it keeps 60', length(h.steps()), 60);
is('and no more files than that', length(filter(lsdir(DIR), (f) => match(f, /^[0-9]+\.json$/s))), 60);
is('the oldest one works', h.changes(h.steps()[0].id)[0].options[0].to, 'c15');
writefile('/etc/config/histbig', sprintf("config x 'x'\n\toption v '%s'\n", join('', map(split(sprintf('%60000s', ''), ''), () => 'x'))));
for (let i = 0; i < 12; i++) {
	set('histbig', 'x', 'n', `${i}`);
	h.note('dns');
}
let bytes = 0;
for (let f in lsdir(DIR))
	bytes += stat(`${DIR}/${f}`).type == 'file' ? stat(`${DIR}/${f}`).size : 0;
is('it stays small', bytes < 500 * 1024, true);
is('only root can read it', [ stat(DIR).mode & 0o777, stat(`${DIR}/steps.json`).mode & 0o777, stat(`${DIR}/last/histtest`).mode & 0o777 ], [ 0o700, 0o600, 0o600 ]);

// another version of the firmware
const rel = readfile('/etc/openwrt_release');
writefile('/etc/openwrt_release', "DISTRIB_REVISION='another'\n");
const kept = all();
is('not over an upgrade', match(h.go_back(h.steps()[0].id).error, /upgrade/) != null, true);
is('and nothing changed', all(), kept);
writefile('/etc/openwrt_release', rel);

for (let bad in [ 0, 999999, '../x' ])
	is('a step that is not there', h.go_back(bad).ok, null);
unlink('/etc/config/histtest');
unlink('/etc/config/histnew');
unlink('/etc/config/histbig');
h.clear();
printf(failed ? 'history: %d failed\n' : 'ok - history: steps, passwords, going back, limits, upgrade\n', failed);
exit(failed ? 1 : 0);
