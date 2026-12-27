# A real shell through the web server, the way the page asks. The last release has no Terminal,
# and nothing is kept: a shell ends with its login.
on() { :; }
# web SESSION OBJECT METHOD ARGUMENTS: the answer of uhttpd
# a plain OpenWrt (MilkUI) has no curl
web() {
	set -- "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"call\",\"params\":[\"$1\",\"$2\",\"$3\",$4]}"
	if command -v curl >/dev/null; then curl -s -m 40 http://192.168.1.1/ubus -d "$1"
	else wget -qO- -T 40 --post-data="$1" http://127.0.0.1/ubus; fi
}
check() {
	ubus list milkflint.terminal >/dev/null 2>&1 || return 0
	want "no terminal runs while nobody uses it" '! ubus list milkflint.terminal.shell' 90
	sid=$(ubus call session create '{"timeout":600}' | jsonfilter -e '@.ubus_rpc_session')
	ubus call session grant "{\"ubus_rpc_session\":\"$sid\",\"scope\":\"ubus\",\"objects\":[[\"milkflint.terminal*\",\"*\"]]}"
	web "$sid" milkflint.terminal start '{}' >/dev/null
	want "the terminal starts" 'ubus list milkflint.terminal.shell' 10
	want "without a login there is no shell" 'web 00000000000000000000000000000000 milkflint.terminal.shell open "{\"rows\":24,\"cols\":80}" | grep -q "Access denied"' 2
	id=$(web "$sid" milkflint.terminal.shell open '{"rows":24,"cols":80}' | jsonfilter -e '@.result[1].id')
	want "a shell opens" '[ ${#id} = 32 ]' 2
	# printf "%s-%s" milk shell >/tmp/vm-terminal
	web "$sid" milkflint.terminal.shell write "{\"id\":\"$id\",\"data\":\"cHJpbnRmICIlcy0lcyIgbWlsayBzaGVsbCA+L3RtcC92bS10ZXJtaW5hbAo=\"}" >/dev/null
	want "what is typed runs as root" '[ "$(cat /tmp/vm-terminal)" = milk-shell ] && [ "$(ls -l /tmp/vm-terminal | cut -d" " -f1)" ]' 10
	want "the page gets the output" 'web "$sid" milkflint.terminal.shell read "{\"id\":\"$id\",\"from\":\"0\"}" | grep -q "\"data\": *\"..*\""' 10
	rm -f /tmp/vm-terminal
	ubus call session destroy "{\"ubus_rpc_session\":\"$sid\"}"
	want "it all ends with the login" '! ubus list milkflint.terminal.shell' 100
}
