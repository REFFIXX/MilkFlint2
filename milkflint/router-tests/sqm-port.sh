#!/bin/ash
# An upgrade puts a queue of sqm-scripts' example (eth1) on the internet port, and leaves every other
# queue alone (features/sqm/uci-defaults).
script=${1:?the uci-defaults of sqm}
failed=0
check() { if [ "$2" = "$3" ]; then echo "ok - $1"; else echo "not ok - $1: $2, not $3"; failed=1; fi; }
printf '#!/bin/sh\n' >/etc/init.d/sqm
chmod +x /etc/init.d/sqm
# case WAN-DEVICE WAN-PROTO QUEUE PORT ENABLED DOWNLOAD UPLOAD [OTHER-NETWORK-DEVICE]
router() {
	printf "config interface 'wan'\n\toption device '%s'\n\toption proto '%s'\n" "$1" "$2" >/etc/config/network
	[ -z "$8" ] || printf "config interface 'other'\n\toption device '%s'\n\toption proto 'dhcp'\n" "$8" >>/etc/config/network
	printf "config device\n\toption name 'br-lan'\n\toption type 'bridge'\n\tlist ports 'eth1'\n" >>/etc/config/network
	printf "config queue '%s'\n\toption interface '%s'\n\toption enabled '%s'\n\toption download '%s'\n\toption upload '%s'\n" "$3" "$4" "$5" "$6" "$7" >/etc/config/sqm
	sh "$script" || failed=1
	uci -q get "sqm.$3.interface"
}
check 'the example goes to the internet port (Beryl AX, Beryl 7, Brume 2)' "$(router eth0 dhcp eth1 eth1 0 85000 10000)" eth0
check 'also on the Flint 2' "$(router wan dhcp eth1 eth1 0 85000 10000)" wan
check 'and when it was turned on with speeds' "$(router wan dhcp eth1 eth1 1 900000 400000)" wan
check 'the speeds and the switch stay' "$(uci get sqm.eth1.enabled) $(uci get sqm.eth1.download) $(uci get sqm.eth1.upload)" '1 900000 400000'
sh "$script"
check 'a second upgrade changes nothing' "$(uci get sqm.eth1.interface)" wan
check 'PPPoE has a port of its own' "$(router eth0 pppoe eth1 eth1 1 900000 400000)" pppoe-wan
check 'where eth1 is the internet port, it stays (Flint 2)' "$(router eth1 dhcp eth1 eth1 1 900000 400000)" eth1
check 'a second internet line on eth1 keeps its queue' "$(router wan dhcp eth1 eth1 1 900000 400000 eth1)" eth1
check 'a queue on a port that someone chose stays' "$(router wan dhcp mine lan2 1 900000 400000)" lan2
check 'and one with the name of the example, on another port' "$(router wan dhcp eth1 lan3 1 900000 400000)" lan3
exit $failed
