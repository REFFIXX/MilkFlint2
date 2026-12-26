# MilkFlint2 1.0.7

OpenWrt `main` · kernel **6.18.68** · GL.iNet GL-MT6000 (Flint 2) only · **Monokai milk** theme.

The biggest MilkFlint2 update so far. It brings everything from MilkFlint4 3.2.5, 3.2.6, and 3.2.7 that the Flint 2 has the hardware for.

**In short**

- **Undo by itself**: a change that locks you out goes back after a minute.
- **A page for each device**: its data, blocked sites, VPN, pause, and a **speed limit**.
- **Alerts on your phone**, and a **Weekly Report**.
- **Smart Queue measures your line** and suggests the limits.
- A new **USB Sharing**, a **USB modem or phone** as a backup connection, and **Cloudflare Tunnel**.
- **AmneziaWG**, and fixes that keep your devices inside the VPN.
- **banIP 2.0.1**, and **Data Usage** that counts right.
- What you turn on stays on after a restart and an upgrade.

## New

### Undo by itself

- Before a change to the network, Wi-Fi, or firewall, the router keeps a copy of your settings. If your browser cannot reach the router after the change, the old settings come back.
- That takes 60 seconds. Changes to Wi-Fi, HTTPS, or the router's address get longer, because a device needs time to connect again.

### A page for each device

- Click a device in **All Devices**. One page shows if it is online, the data it used, and the sites that were blocked for it.
- **Speed limit**: the most that one device gets from the internet, down and up. Copying between devices at home is not limited. While a device has a limit, hardware flow offload is off.
- Pause its internet for an hour or until you resume it, and switch the VPN on or off for only this device.
- **All Devices** shows online and offline devices in two groups. **Clear** takes devices that are gone off the list.

### Alerts and the Weekly Report

- In **Notifications**: a new device, the internet was down, an attack was blocked, new MilkFlint firmware, and the weekly report. Each has its own switch.
- **Weekly Report**, under **Devices**: data used by each device, outages with their times, blocked threats, new devices, and the devices with weak Wi-Fi. It stays on the router, and you can turn it off.

### Smart Queue measures your line

- Press **Measure** in **Smart Queue**. The router fills the line for about 25 seconds, suggests limits, and tells you if you can leave Smart Queue off. Nothing changes before you save.

### USB

- **USB Sharing** (by simonsolts) is new: a card for each disk, shares with their own people and rights, pause and resume, Time Machine, folders for TVs, and **Eject**.
- The format window shows what will be deleted before you start it, and each step while it runs. Choose **ext4** or **exFAT**.
- **After the upgrade, make your shares again**, and choose your folders for TVs again. The files on the disks stay. If sharing was off, all old shares are paused once.
- A **USB modem**, or an Android phone with USB tethering, can take over when the main connection stops. Set it up on **Internet** or **Multi-WAN**.

### More

- **Cloudflare Tunnel**: paste the token of a tunnel you made in the Cloudflare dashboard. The page installs the program.
- **AmneziaWG** in **Send Through a VPN**: WireGuard with its packets disguised, for networks that block VPNs. Import your provider's `.conf` file.
- **Live Traffic** has filters, speeds, and a replay of the last 10 minutes.

## Fixed

### VPN

- **With Kill switch off, devices went around a VPN that was working.** The router took the tunnel for dead. Now it asks the server first, and devices go out directly only when it does not answer.
- With Multi-WAN on, the VPN keeps working when an internet line comes back.
- Deleting the last saved profile removes it, with its private key.
- IVPN sign-in works in Burrow VPN.

### banIP 2.0.1

- Your lists, countries, allowlist, and blocklist carry over.
- Every internet line is protected, also with Multi-WAN or a USB modem.
- Open connections of an address end at once when banIP blocks it.
- Country rules are there right after a restart. A list that cannot be reached is skipped.

### Networks

- **Data Usage** could show far too much with hardware flow offload on, by 4 GB at a time. New traffic counts right from the first start.
- A VLAN with its own DNS server no longer has its lookups redirected to the router. A DNS server on another network of the router works.
- IPv6 on the LAN is there after a restart, also with Mesh installed. UPnP comes back after an upgrade.
- **Use as internet** says which cable to move, and refuses a port that carries a second internet line.

### Settings

- Multi-WAN, Tailscale, USB sharing, UPnP, and the firewall log come back after an upgrade that keeps the settings.
- The system, Wi-Fi, and firewall logs survive a restart. You can turn that off on **Logs** and **Firewall Log**.
- When the storage was full, a save could empty a settings file. Now the old settings stay, and the page says so.
- A backup file that is damaged is refused before anything changes.
- SSH keys on **Router Access** work over HTTP.

## Under the hood

- OpenWrt `main` of 24 December 2026, with the Wi-Fi driver (`mt76`), `mac80211`, `hostapd`, `wifi-scripts`, `netifd`, `uci`, and `firewall4` of the same commit. These are the same as in MilkFlint4 3.2.7.
- Security fixes from OpenWrt for `dnsmasq`, `dropbear`, and OpenSSL.
- The package feeds are pinned, so the same tag always builds the same packages.
- Before a release, a test turns the features on in a virtual machine, restarts it, cuts its power, and upgrades it from the last release with the settings kept.
- MilkFlint2 now follows MilkFlint4: each release there opens a tested pull request here.

## Upgrade

- **From MilkFlint2 1.0.0 up to 1.0.3:** leave **Keep settings** on.
- **From GL.iNet stock or official OpenWrt:** turn **Keep settings** off.
- Use the file that ends in `squashfs-sysupgrade.bin`. The router restarts by itself after 3 to 5 minutes.
- After the upgrade, make your USB shares again.

## On-router checks

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- Confirm both Wi-Fi bands start and a client can associate on each band.
