#!/bin/ash
# An AdGuard Home that its owner set up is recognised and left alone, and one that OpenWrt only
# started is not taken for it. Runs in the container of run-plugins.sh.
set -eu
[ -f /.dockerenv ] || { echo "only in Docker"; exit 1; }
own=/etc/adguardhome/adguardhome.yaml
ask() { ubus call milkflint.adguardhome "$@"; }
fail() {
	echo "not ok - $*"
	exit 1
}

printf '#!/bin/sh\nwhile :; do sleep 1; done\n' >/usr/bin/AdGuardHome
[ -e /etc/init.d/adguardhome ] || printf '#!/bin/sh\n' >/etc/init.d/adguardhome
chmod +x /usr/bin/AdGuardHome /etc/init.d/adguardhome
mkdir -p /etc/adguardhome
/usr/bin/AdGuardHome --config "$own" --no-check-update &
pid=$!
trap 'kill $pid; rm -f /usr/bin/AdGuardHome $own' EXIT
sleep 1

! ask status | grep -q '"theirs"' || fail "one without settings is nobody's yet"
printf 'http:\n  address: 0.0.0.0:3000\ndns:\n  bind_hosts:\n    - 192.168.10.2\n  port: 53\n' >"$own"
answer=$(ask status)
echo "$answer" | grep -q "\"file\": \"$own\"" || fail "its settings file: $answer"
echo "$answer" | grep -q '"url": "http://[0-9.]*:3000/"' || fail "its address: $answer"
echo "$answer" | grep -q '"dns_port": 53' || fail "its port: $answer"
ask setup '{"router_login":true}' | grep -q '"error": "theirs"' || fail "a second one is refused"
[ ! -e /srv/adguardhome/AdGuardHome.yaml ] || fail "settings of a second one are written"
sed -i 's/0.0.0.0:3000/127.0.0.1:3000/' "$own"
ask status | grep -q '"url": null' || fail "a page that only the router can open gets no link"
echo "ok - an AdGuard Home of the owner stays as it is"
