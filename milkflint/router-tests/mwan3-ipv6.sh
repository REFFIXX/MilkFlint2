#!/bin/ash
# Issue 151: the first start after an upgrade gives a Multi-WAN policy that has no IPv6 line the normal
# route as its last resort. Usage: ash mwan3-ipv6.sh UCI-DEFAULTS
script=$1; failed=0
is() { [ "$(uci -q get "$2")" = "$3" ] && echo "ok - $1" || { echo "not ok - $1: $2 is '$(uci -q get "$2")', not '$3'"; failed=1; }; }
start() { # the config that mwan3 brings, with changes on stdin
	rm -f /etc/config/milkflint; mkdir -p /etc/milkflint; touch /etc/config/milkflint /etc/milkflint/mwan3.initialized
	cat >/etc/config/mwan3 <<-X
		config interface 'wan'
			option enabled '1'
			option family 'ipv4'
		config interface 'wan6'
			option enabled '0'
			option family 'ipv6'
		config member 'wan_m1_w3'
			option interface 'wan'
		config member 'wan6_m1_w3'
			option interface 'wan6'
		config member 'modem_backup'
			option interface 'modem'
		config policy 'wan_only'
			list use_member 'wan_m1_w3'
			list use_member 'wan6_m1_w3'
		config policy 'balanced'
			list use_member 'wan_m1_w3'
			list use_member 'wan6_m1_w3'
		config policy 'mine'
			list use_member 'wan_m1_w3'
			list use_member 'modem_backup'
	X
	uci -q batch; uci commit mwan3
	sh "$script" || { echo "not ok - it ends without a fault"; failed=1; }
}
start </dev/null
is 'the policy that all traffic uses' mwan3.balanced.last_resort default
is 'a policy with our backup line' mwan3.mine.last_resort default
is 'a policy for one line stays strict' mwan3.wan_only.last_resort ''
is 'it is noted' milkflint.defaults.mwan3_ipv6 1
uci delete mwan3.balanced.last_resort; uci commit mwan3; sh "$script"
is 'it runs once: a later choice stays' mwan3.balanced.last_resort ''
echo "set mwan3.wan6.enabled='1'" | start
is 'a home with an IPv6 line' mwan3.balanced.last_resort ''
echo "set mwan3.balanced.last_resort='blackhole'" | start
is 'a last resort that a person chose' mwan3.balanced.last_resort blackhole
rm -f /etc/config/milkflint /etc/config/mwan3; touch /etc/config/milkflint
sh "$script" && echo 'ok - a router without Multi-WAN' || { echo 'not ok - a router without Multi-WAN'; failed=1; }
exit $failed
