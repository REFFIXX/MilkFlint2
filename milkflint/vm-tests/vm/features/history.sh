# The steps are kept over a restart and an upgrade, and the way back gives the
# old setting to the service too. The last release has no history.
on() {
	ubus call milkflint.history note '{"page":""}' >/dev/null 2>&1 || return 0
	uci set system.@system[0].notes='first'
	uci commit system
	ubus call milkflint.history note '{"page":"time"}' >/dev/null
}
steps() { ubus call milkflint.history list | jsonfilter -e '@.steps[*].page' | grep -c "^$1$"; }
check() {
	want "the router keeps a history" 'ubus call milkflint.history list | grep -q steps'
	# nothing to go back with, so nothing may be changed
	ubus call milkflint.history list >/dev/null 2>&1 || return 0
	ubus call milkflint.history note '{"page":""}' >/dev/null
	old=$(uci -q get system.@system[0].hostname)
	uci set system.@system[0].hostname='vm-history'
	uci commit system
	reload_config
	want "the service has the new name" '[ "$(cat /proc/sys/kernel/hostname)" = vm-history ]'
	id=$(ubus call milkflint.history note '{"page":"time"}' | jsonfilter -e '@.step')
	want "a save is a step" '[ -n "$id" ]' 2
	want "it says what changed" 'ubus call milkflint.history changes "{\"id\":$id}" | grep -q vm-history' 2
	want "it goes back" 'ubus call milkflint.history go_back "{\"id\":$id}" | grep -q "\"ok\": true"' 2
	ubus call milkflint.undo confirm >/dev/null
	is system.@system[0].hostname "$old"
	# the other tests need the old name, also when this one failed
	if [ "$(uci -q get system.@system[0].hostname)" != "$old" ]; then
		uci set system.@system[0].hostname="$old"
		uci commit system
		reload_config
	fi
	want "the service has the old name again" '[ "$(cat /proc/sys/kernel/hostname)" = "$old" ]'
	want "the way back is a step too" '[ "$(steps history)" -gt 0 ]' 2
	want "only root can read it" '[ "$(ls -ld /etc/milkflint/history | cut -c1-10)" = drwx------ ]' 2
}
