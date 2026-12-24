# MilkFlint2 1.0.2

Performance, roaming, and USB sharing update for the **GL.iNet GL-MT6000 (Flint 2)** on pinned OpenWrt `main` (`dad8b7a1014e362f79dc80c8f76438d6b224a28b`) / kernel **6.18** / **`mt7915e`** Wi-Fi 6 (`phy0` 2.4 GHz + `phy1` 5 GHz).

- **OpenWrt `main` base SHA:** `dad8b7a1014e362f79dc80c8f76438d6b224a28b`
- **Target:** `mediatek/filogic` · `glinet_gl-mt6000` (`cat /tmp/sysinfo/board_name` → `glinet,gl-mt6000`)
- **Port contract:** `eth1` (2.5G WAN, `gmac1` → `phy1`), `lan1` (2.5G LAN, MT7531 `port@5` → `phy7`), `lan2`–`lan5` (1G LAN, MT7531 `port@0`–`port@3`). `eth0` (`gmac0` ↔ MT7531 `port@6`) remains internal and protected from user link bounce.
- **Upgrade policy:** **Keep settings: ON** when upgrading from **MilkFlint2 1.0.0** or **1.0.1**. Leave **Keep settings: OFF** (`sysupgrade -n`) when coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds.
- **Hardware verification status:** **Pending.** Build, static, `ucode -c`, unit, browser, 54-route crawl, and USB page edge-case checks pass; real on-router GL-MT6000 validation has not been performed yet.

## Highlights

### Software flow offload with Smart Queue
- Software flow offload can keep CAKE download shaping: the flowtable stops at a PPPoE or VLAN device that has tc ingress, offloaded IPv4 packets keep their conntrack entry, and IFB runs the netfilter ingress hook on shaped packets.
- Hardware flow offload still bypasses Smart Queue.

### CAKE / `cake_mq`
- Overflow-heap sift fix, IFB queue spreading, demand/host rate sharing, cake_mq debugfs unload fix, split-GSO batching, and IFB `direct_xmit` for CAKE.

### usteer-next-r5
- Keeps the pinned `e6549816` remote-message checks and adds channel-specific beacon reports, silent leftover-station removal after a roam, and a roam reject limit.
- Defaults written once: `moved_sta_timeout=3000`, `roam_reject_limit=3`. Drop and band-return stay off.

### bridger and MT7531 roaming
- `bridger` is installed and starts at boot.
- Bridge `NTF_USE` refreshes are treated as learned frames so a client that roams back is not stuck on the old LAN port.

### USB sharing (from MilkFlint4)
- Format a USB disk as ext4 or exFAT, pick a folder on a mounted disk, give people their own share accounts, choose the TV folder, and offer Time Machine on ext4.
- Flint 2 keeps the 1.0.1 path and NFS guards: shares stay on a mounted `/mnt/` path with no symlink escape, and NFS exports stay on the LAN subnet.

## Keep settings

- **Upgrading from MilkFlint2 1.0.0 or 1.0.1:** Leave **Keep settings ON**.
- **Coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds:** Leave **Keep settings OFF** (or pass `-n` to `sysupgrade`).

## On the router

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- **USB sharing** (`#/usb-share`) can format a plugged-in disk, add a share account, and pick a folder without typing `/mnt/` paths.
- **Wi-Fi roaming** (`#/wifi-roaming`) still enables usteer, and a client that moves to another AP does not leave a stuck station entry.
- **Smart Queue** with software flow offload still shapes downloads.
- `eth1` (2.5G WAN), `lan1` (2.5G LAN), and `lan2`–`lan5` (1G LAN) link cleanly; `eth0` remains protected.
