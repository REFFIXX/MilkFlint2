# A disk in the USB port, formatted and shared by the page's own methods.
disk() { rpc milkflint.usb status "@.disks[0].$1"; }
on() {
	want "the router sees the disk" '[ -n "$(disk id)" ]'
	rpc milkflint.usb format "{\"dev\":\"$(disk name)\",\"id\":\"$(disk id)\",\"fs\":\"ext4\",\"label\":\"VMDISK\",\"confirm\":\"erase\"}" @.started
	want "the format ends well" '[ "$(rpc milkflint.usb format_status @.state)" = complete ]' 90
	rpc milkflint.usb share_save "{\"section\":\"\",\"dev\":\"$(disk name)\",\"id\":\"$(disk id)\",\"path\":\"Films\",\"name\":\"Films\",\"access\":\"guests\",\"people\":[],\"guestWrite\":true,\"show\":true,\"make\":true,\"type\":\"shared\"}" @.ok
}
check() {
	is milkflint.usb.sharing 1
	want "the disk is connected" 'grep -q " /mnt/usb-" /proc/mounts'
	want "the share is there" 'rpc milkflint.usb status "@.shares[*].name" | grep -qx Films'
	want "sharing runs" 'running smbd && enabled samba4 && enabled wsdd2'
	# the pairing with an iPhone needs a USB port too. The last release and MilkUI do not have it.
	case "$(ubus call milkflint.modem status | jsonfilter -e @.pairing)" in off|on) ;; *) return 0 ;; esac
	rpc milkflint.modem iphone '{"on":true}' @.ok
	want "the iPhone pairing runs" 'running usbmuxd && enabled usbmuxd' 10
	never "it does not end by itself" 'sleep 5; ! running usbmuxd'
	rpc milkflint.modem iphone '{"on":false}' @.ok
	want "it is off again" '! running usbmuxd && ! enabled usbmuxd' 10
}
