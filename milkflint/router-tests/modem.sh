#!/bin/sh
# Calls the real USB modem plugin. run-modem.sh starts this in a container.
# sys-modem/ has a phone, a QMI and an MBIM modem, an iPhone, and a USB network
# card whose driver is not a modem's.
mkdir -p /var/run/ubus /lib/netifd/proto
rm -f /lib/netifd/proto/mbim.sh
touch /lib/netifd/proto/qmi.sh

ubusd &
until ubus list >/dev/null 2>&1; do sleep 1; done
rpcd &
ubus -t 10 wait_for milkflint.modem || { echo "The plugin did not load."; exit 1; }
answer=$(ubus call milkflint.modem status | tr -d '\n\t')

failed=0
check() {
	got=$(echo "$answer" | jsonfilter -e "$3" 2>/dev/null | tr '\n' ' ')
	[ "$got" = "$2 " ] && { echo "ok   $1"; return; }
	failed=1
	echo "FAIL $1"
	echo "     got '$got', not '$2 ', in: $answer"
}

check "the modems, and no other network device" "eth4 usb0 wwan0 wwan1" '@.devices[*].netdev'
check "how each one connects" "dhcp dhcp qmi mbim" '@.devices[*].proto'
check "a phone has no control port" "" '@.devices[1].control'
check "the control port of a QMI modem" "/dev/cdc-wdm0" '@.devices[2].control'
check "the control port of an MBIM modem" "/dev/cdc-wdm1" '@.devices[3].control'
check "the maker" "Google" '@.devices[1].maker'
check "the product" "Pixel 9" '@.devices[1].product'
check "the USB id" "1199:9091" '@.devices[3].usb_id'
check "an iPhone" "true" '@.iphone'
check "a dialler that is installed" "true" '@.dialers.qmi'
check "a dialler that is not" "false" '@.dialers.mbim'

# ---- the pairing with an iPhone ----
again() { answer=$(ubus call milkflint.modem status | tr -d '\n\t'); }
is() { [ "$2" = "$3" ] && echo "ok   $1" || { failed=1; echo "FAIL $1: '$2', not '$3'"; }; }
runs() { [ -f /tmp/usbmuxd-runs ] && echo on || echo off; }
check "an OpenWrt without the pairing service" "missing" '@.pairing'
answer=$(ubus call milkflint.modem iphone '{"on":true}' | tr -d '\n\t')
check "it can't be turned on there" "false" '@.ok'
mkdir -p /lib/modules/6 /etc/lockdown
touch /lib/modules/6/ipheth.ko
[ -f /etc/config/milkflint ] || touch /etc/config/milkflint
cat >/etc/init.d/usbmuxd <<'EOF'
#!/bin/sh /etc/rc.common
START=94
start() { touch /tmp/usbmuxd-runs; }
stop() { rm -f /tmp/usbmuxd-runs; }
EOF
chmod +x /etc/init.d/usbmuxd
/etc/init.d/usbmuxd enable
touch /tmp/usbmuxd-runs
sh /features/modem/uci-defaults
is "a new image has it off" "$(runs)" off
again; check "and says so" "off" '@.pairing'
answer=$(ubus call milkflint.modem iphone '{"on":true}' | tr -d '\n\t')
check "Use this iPhone" "true" '@.ok'
is "it runs" "$(runs)" on
is "only root reads the keys of the trust" "$(ls -ld /etc/lockdown | cut -c1-10)" drwx------
again; check "it starts with the router" "on" '@.pairing'
/etc/init.d/usbmuxd disable
sh /features/modem/uci-defaults
again; check "it is on again after an upgrade" "on" '@.pairing'
answer=$(ubus call milkflint.modem iphone '{"on":false}' | tr -d '\n\t')
check "Stop using iPhones" "true" '@.ok'
is "it stopped" "$(runs)" off
sh /features/modem/uci-defaults
again; check "and stays off after an upgrade" "off" '@.pairing'
exit "$failed"
