# MilkFlint2 1.0.0

Initial **MilkFlint2 1.0.0** port for the **GL.iNet GL-MT6000 (Flint 2)** on stock upstream OpenWrt `main` / kernel **6.18**, built around MT7986A and upstream **`mt7915e`** Wi-Fi 6 (2.4 GHz `phy0` + 5 GHz `phy1`).

- **OpenWrt `main` base SHA:** `dad8b7a1014e362f79dc80c8f76438d6b224a28b`
- **Target:** `mediatek/filogic` · `glinet_gl-mt6000` (`cat /tmp/sysinfo/board_name` → `glinet,gl-mt6000`)
- **Port contract:** `eth1` (2.5G WAN, `gmac1` → `phy1`), `lan1` (2.5G LAN, MT7531 `port@5` → `phy7`), `lan2`–`lan5` (1G LAN, MT7531 `port@0`–`port@3`). `eth0` (`gmac0` ↔ MT7531 `port@6`) is the internal CPU conduit and stays protected from user link bounce.
- **Upgrade policy:** **Keep settings: OFF** (`sysupgrade -n`) when coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds.
- **Hardware verification status:** **Pending.** Real GL-MT6000 hardware verification has not been run yet and is required before tagging `v1.0.0` or claiming hardware validation.

## Included features

- **Monokai milk React UI** (`milkflint-ui` + `milkflint-bcrypt`) served at `/` by default, with Honey milk, Plain milk, Proof, and Minimamilk themes, `Ctrl+K` search, First-Boot Setup Checklist, Health & Conflicts detector, and `explain()` **Why?** cues with `recommended` defaults.
- **Dual 2.5G + MT7531 switching & VLANs:** Dedicated **VLANs & ports** (`#/vlans`) mapped to `eth1` and `lan1`–`lan5`, DHCP pools, 802.1Q trunks, per-VLAN VPN routing, and **Network diagnostics → 2.5G WAN / PHY health** with confirmation-gated link bounce (`eth0` protected) and redacted diagnostics bundle export.
- **Wi-Fi 6 radio stack (`mt7915e`):** `kmod-mt7915e`, `kmod-mt7986-firmware`, `mt7986-wo-firmware`, `wpad-mbedtls`, `usteer`, `mesh11sd`, `ip-full`, `vxlan`, `kmod-nft-bridge`. Includes Wi-Fi Radar, 5 GHz DFS radar scan (`acs_exclude_dfs=1` default on auto), Wi-Fi health, guest Wi-Fi, 802.11r/k/v roaming, and `GB` bootstrap country when unset/`00`. All hostapd lookups stay multi-radio safe via `resolve_radio()` / `hostapd_state()`.
- **DNS & filtering:** Persistent **AdGuard Home** (`/srv/adguardhome`), `dnsproxy` (`0.87.1`), `dnsmasq-full` (`nftset`), **banIP** (`1.9.1`), **Firewall Log** (`luci-app-log-viewer` + `libmaxminddb`), **Content Filtering**, and **Device Control**.
- **VPN & remote access:** **Burrow VPN** (`v0.4.0`, pinned feed `9a76828`) with AirVPN, ProtonVPN, IVPN (`1.0.0`), Mullvad, NordVPN, and generic WireGuard, plus `kmod-wireguard`, `wireguard-tools`, **Tailscale** (`kmod-tun` in-image), Dynamic DNS (`ddns-scripts`, Cloudflare), GRE, and **Multi-WAN** (`mwan3`).
- **Live traffic & monitoring:** **Live traffic** (`#/traffic-flow`) with offline 3D spinning globe and pipeline (DB-IP Lite GeoIP/ASN bundled in CI), **Data usage** (`nlbwmon` + `kmod-nf-conntrack-netlink`), **Network quality**, **UPnP** (`miniupnpd-nftables`), and persistent logs (`/root/milkflint-logs`).
- **Performance & SQM:** **Smart Queue** (`sqm-scripts`, `kmod-sched-core`, `kmod-sched`, `kmod-sched-cake`, `kmod-sched-ctinfo`, `kmod-ifb`) installed and **off** on first boot; kernel-matched `kmod-inet-diag`, `kmod-netlink-diag`, `kmod-nft-tproxy`, `kmod-nft-socket`, and opt-in `kmod-tcp-bbr`.
- **Platform, packages & USB 3.0:** Native **Software & Packages** (`apk`) with pinned/runtime locks and snapshot `kmod-*` blocking, opt-in **LuCI access** (`milkflint.luci.access=0` by default, the only `/cgi-bin/luci` exit) with third-party App Launcher and auto-off timer, on-router config snapshots (`/etc/milkflint/snapshots`), `keep.d/milkflint` persistence, and **USB 3.0 storage & sharing** (`kmod-usb3`, UAS, ext4/exFAT/NTFS3/vfat, Samba4, miniDLNA, wsdd2, NFS — all off until enabled).
- **CI & guardrails:** `scripts/check-milkflint.py` (including Flint 2-only package/identifier guards), `scripts/release-prep.py`, `scripts/require-green-check.py`, `scripts/upstream-watch.py` (seeded in `milkflint/upstream-accepted.txt`), `ucode -c` compile checks, and `pnpm check` UI verification.

## Dropped BE14000-only features

MilkFlint2 intentionally omits every GL-BE14000 (Flint 4) hardware-specific feature and package:

- GL-BE14000 target, image profile, DTS, and `lan2`–`lan9` 10-port layouts
- Wi-Fi 7 / 6 GHz / MLO UI and drivers (`kmod-mt7996e`, `kmod-mt7996-firmware`, `kmod-mt7996-233-firmware`)
- 10G WAN / RTL8261C PHY firmware (`rtl8261c-firmware`), YT9224 switch, and SFP (`kmod-sfp`)
- PWM fan control (`kmod-hwmon-pwmfan`)
- Front-panel touchscreen LCD (`lcd-setup`, `glinet-panel-ui`, `milkflint4-lcd-control`, `udhcpsnoop`, `mipi-dbi-glinet-gl-be14000`, `kmod-input-touchscreen-hynitron-cst3530`)

## Keep settings

When flashing **MilkFlint2 1.0.0** from GL.iNet stock, official OpenWrt, or older MilkFlint builds, leave **Keep settings OFF** (or pass `-n` to `sysupgrade`). The Upgrade page defaults **Keep settings** to off for non-MilkFlint2 origins.

## On the router

Pending real GL-MT6000 hardware verification before tagging `v1.0.0`:

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- `cat /tmp/sysinfo/board_name` prints `glinet,gl-mt6000`, `eth1` negotiates WAN (up to 2.5G), `lan1` negotiates LAN (up to 2.5G), and `lan2`–`lan5` negotiate 1G.
- Network diagnostics shows **2.5G WAN / PHY** health, lets you bounce `eth1` / `lan1`–`lan5` with confirmation, and keeps `eth0` unbounceable.
- Both 2.4 GHz (`phy0`) and 5 GHz (`phy1`) Wi-Fi 6 radios start after choosing a country; no 6 GHz or MLO controls appear.
- `apk update` completes without `UNTRUSTED signature` warnings, and Software & Packages locks pinned/runtime-critical packages.
- LuCI access stays off by default; turning it on exposes the App Launcher and auto-off timer.
- USB 3.0 storage/sharing stays off until enabled, and persisted paths in `keep.d/milkflint` survive a reboot and keep-settings MilkFlint2 upgrade.
