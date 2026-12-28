# A site and a category of apps that a person blocks. It needs AdGuard Home, which adguardhome.sh turns on.
on() {
	rpc milkflint.contentfilter quick_block '{"domain":"blocked.example"}' @.ok
	uci set milkflint.contentfilter.enabled=1
	uci add_list milkflint.contentfilter.category=social
	uci set milkflint.contentfilter.block_dot=1
	uci add_list milkflint.contentfilter.allow_dns=198.51.100.53
	uci commit milkflint
	rpc milkflint.contentfilter sync @.ok
}
check() {
	is milkflint.contentfilter.block_domain blocked.example
	never "a device at home cannot find the blocked site" "sleep 5; at_home nslookup blocked.example 192.168.1.1 | grep -q $WEB"
	# AdGuard Home refuses all the apps for one name that it does not know
	want "AdGuard Home took the settings" '[ "$(rpc milkflint.contentfilter status "@.ready.sync.refused[*]")" = "" ] && rpc milkflint.contentfilter status @.ready.sync.synced_at' 90
	want "encrypted DNS is blocked, but not to the allowed server" 'nft list table inet milkflint_adguardhome | grep -q "block encrypted DNS" && nft get element inet milkflint_adguardhome cf_ok_ip "{ 198.51.100.53 }"' 60
	never "Social media blocks TikTok" "at_home nslookup www.tiktok.com 192.168.1.1 | grep -q $WEB"
	want "but it finds others" "at_home nslookup allowed.example 192.168.1.1 | grep -q $WEB"
}
