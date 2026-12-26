<p align="center">
  <img src="milkflint/logo.svg" width="140" alt="MilkFlint2 — flint half full of milk with a Monokai pink 2">
</p>

<h1 align="center">MilkFlint2</h1>

<p align="center">
  <strong>Stock upstream OpenWrt <code>main</code> for Flint 2 + Monokai milk UI &amp; curated addons</strong><br>
  <code>GL-MT6000</code> · MT7986A · <strong>kernel 6.18</strong> · Wi‑Fi 6 (<code>mt7915e</code>) · Dual 2.5G · Monokai milk UI
</p>

<p align="center">
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/device-GL--MT6000-fc9867?style=flat-square&labelColor=2d2a2e" alt="GL-MT6000"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/kernel-6.18-78dce8?style=flat-square&labelColor=2d2a2e" alt="kernel 6.18"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/Wi--Fi%206-mt7915e-a9dc76?style=flat-square&labelColor=2d2a2e" alt="Wi-Fi 6 mt7915e"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/roaming-802.11r%2Fk%2Fv-ff6188?style=flat-square&labelColor=2d2a2e" alt="Wi-Fi roaming"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/mesh-802.11s%20%2B%20usteer-ab9df2?style=flat-square&labelColor=2d2a2e" alt="802.11s mesh"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/theme-Monokai%20milk-fcfcfa?style=flat-square&labelColor=2d2a2e&color=ff6188" alt="Monokai milk"></a>
  <a href="https://openwrt.org"><img src="https://img.shields.io/badge/base-OpenWrt%20main-fc9867?style=flat-square&labelColor=2d2a2e" alt="OpenWrt main"></a>
</p>

---

**MilkFlint2 1.0.7** is open-source, stock-based **OpenWrt `main`** firmware tuned specifically for the **GL.iNet Flint 2 (`GL-MT6000`)** — pairing kernel **6.18**, upstream **`mt7915e`** Wi‑Fi 6 (2.4 GHz + 5 GHz), dual 2.5G ports (`eth1` WAN, `lan1` LAN), and four 1G LAN ports (`lan2`–`lan5`) with a fast **Monokai milk** web UI.

- **Pure Flint 2 focus:** GL-MT6000 only, clean OpenWrt `main` drivers, no closed `mt_wifi` blobs, no ported sysctl hacks, and no BE14000-only hardware packages.
- **Everyday power-user UI:** Dedicated **VLANs & ports**, live **2.5G WAN / PHY** health, native **Software & Packages (`apk`)**, **Performance tuning** with live readback, **USB 3.0 storage & sharing**, and an opt-in **LuCI App Launcher** when you need it.
- **Built-in stack:** Persistent **AdGuard Home**, **Burrow VPN** (AirVPN, ProtonVPN, IVPN, Mullvad, NordVPN, WireGuard), **Tailscale**, **banIP**, **Live traffic** (3D globe & pipeline), **Wi‑Fi Radar & Mesh**, **Smart Queue (CAKE)**, and **TProxy / BBR** kernel modules ready to go.

> [!IMPORTANT]
> **Upgrading from an earlier MilkFlint2?** Leave **Keep settings ON**.  
> **Coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds?** Leave **Keep settings OFF** (or run `sysupgrade -n`).  
> Real GL-MT6000 hardware verification is still pending; do not assume RF/PHY/sysupgrade behavior is hardware-validated until tested on a router.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ff6188?style=flat-square" alt=""> Features</h2>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><b>1. Firewall Previews &amp; Diagnostics</b><br>
      Plain-English Firewall &amp; Port Forward <em>Change previews</em>, built-in Ping / Traceroute / DNS / Route lookup, live <b>2.5G WAN / PHY</b> health &amp; gentle bounce (<code>eth1</code> and <code>lan1</code>–<code>lan5</code>; <code>eth0</code> stays protected), redacted diagnostics bundle, UPnP IPv6 pinholes (<code>miniupnpd-nftables</code>), <code>nlbwmon</code>, Dynamic DNS, GRE, and Multi-WAN (<code>mwan3</code>).</p>
    </td>
    <td width="50%" valign="top">
      <p><b>2. Wi‑Fi Radar, Health &amp; Mesh</b><br>
      Dual-band Wi‑Fi 6 on <code>mt7915e</code> (2.4 GHz <code>phy0</code> + 5 GHz <code>phy1</code>), polar nearby-network radar, 5 GHz DFS radar scanner, weakest-client ranking, 802.11r/k/v + <code>usteer</code>, and <code>mesh11sd</code> (quiet until configured).</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>3. Persistent AdGuard Home &amp; DNS</b><br>
      Native AdGuard Home integration with work directory and query history persisted on <code>/srv/adguardhome</code>, plus <code>dnsproxy</code> 0.87.1 and <code>dnsmasq-full</code> (<code>nftset</code> domain bypass).</p>
    </td>
    <td width="50%" valign="top">
      <p><b>4. Burrow VPN, AirVPN, IVPN &amp; Tailscale</b><br>
      Native <b>AirVPN</b>, <b>IVPN</b>, <b>ProtonVPN</b>, <b>Mullvad</b>, <b>NordVPN</b>, and generic WireGuard — with kill switch, custom DNS, IPv6 policy, watchdog recovery, and in-image <b>Tailscale</b> (<code>kmod-tun</code> built in).</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>5. banIP Firewall &amp; Live Traffic</b><br>
      Kernel nftables IP blocking with live drop graphs, curated FireHOL / Threat / DoH / Bogon feeds, IP lookup, and auto-blocklist — plus <b>Live traffic</b> (3D spinning globe, device pipeline, top countries/ASNs, port treemaps, and live streams) using offline DB-IP Lite GeoIP/ASN data.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>Monokai milk Web UI (Default at First Boot)</b><br>
      Served immediately at <code>/</code> after flash · zero-flash dark boot · QHD/4K scaling · <code>Ctrl+K</code> search · <b>VLANs &amp; ports</b> · <b>Software &amp; Packages (<code>apk</code>)</b> · opt-in <b>LuCI App Launcher</b> · Honey milk, Plain milk, Proof, and Minimamilk one click away.</p>
    </td>
  </tr>
</table>

<h2><img src="https://img.shields.io/badge/%E2%97%8F-a9dc76?style=flat-square" alt=""> What’s in the image</h2>

<table>
  <tr>
    <td width="170" align="center" valign="middle"><b>Base</b></td>
    <td>Stock upstream <b>OpenWrt <code>main</code></b> (<code>204b548ec5</code>, kernel <b>6.18</b>, <code>glinet_gl-mt6000</code>) — MT7986A, <code>mt7915e</code> + <code>mt7986-wo-firmware</code>, <code>eth1</code> 2.5G WAN, <code>lan1</code> 2.5G LAN, <code>lan2</code>–<code>lan5</code> 1G LAN, no default SQM</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>UI &amp; Theme</b></td>
    <td><code>milkflint-ui</code> (<b>Monokai milk</b> default at <code>/</code>, dedicated <b>VLANs &amp; ports</b>), <code>milkflint-bcrypt</code>, <code>luci</code>, <code>uhttpd-mod-ucode</code>, <code>luci-ssl</code>, <code>luci-theme-footstrap</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Diagnostics &amp; Net</b></td>
    <td><code>miniupnpd-nftables</code>, <code>nlbwmon</code>, <code>ddns-scripts</code>, <code>gre</code>, <code>mwan3</code>, <code>sqm-scripts</code> (off by default, CAKE), <code>kmod-inet-diag</code>, <code>kmod-netlink-diag</code>, <code>kmod-nft-tproxy</code>, <code>kmod-nft-socket</code>, <code>kmod-tcp-bbr</code> (opt-in)</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Wi‑Fi &amp; Mesh</b></td>
    <td><code>kmod-mt7915e</code>, <code>kmod-mt7986-firmware</code>, <code>mt7986-wo-firmware</code>, <code>wpad-mbedtls</code>, <code>usteer</code>, <code>mesh11sd</code>, <code>ip-full</code>, <code>vxlan</code>, <code>kmod-nft-bridge</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>DNS &amp; Filtering</b></td>
    <td><code>adguardhome</code> (<code>/srv/adguardhome</code>), <code>dnsproxy</code> (<code>0.87.1</code>), <code>dnsmasq-full</code> (<code>nftset</code>), <code>banip</code>, <code>luci-app-log-viewer</code>, <code>libmaxminddb</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Burrow VPN &amp; Remote</b></td>
    <td><code>burrow</code> (upstream <code>v0.4.1</code>), <code>burrow-airvpn</code>, <code>burrow-proton</code>, <code>burrow-ivpn</code>, <code>burrow-mullvad</code>, <code>burrow-nord</code>, <code>burrow-wireguard</code>, <code>kmod-wireguard</code>, <code>kmod-amneziawg</code>, <code>tailscale</code> (<code>kmod-tun</code>)</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>USB 3.0 &amp; Sharing</b></td>
    <td><code>kmod-usb3</code>, <code>kmod-usb-storage</code>, <code>kmod-usb-storage-uas</code>, <code>block-mount</code>, ext4/exFAT/NTFS3/vfat, <code>samba4-server</code>, <code>minidlna</code>, <code>wsdd2</code> (services off until enabled)</td>
  </tr>
</table>

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ffd866?style=flat-square" alt=""> Releases</h2>

### 1.0.7

Everything from **MilkFlint4 3.2.7** that the Flint 2 has the hardware for: undo by itself, a page and a speed limit for each device, alerts and a Weekly Report, a Smart Queue that measures your line, the new USB Sharing, a USB modem as backup, Cloudflare Tunnel, AmneziaWG, banIP 2.0.1, and fixes for the VPN kill switch and Data Usage. **Keep settings: ON** from `1.0.0`–`1.0.3`; **OFF** (`sysupgrade -n`) from GL.iNet stock and official OpenWrt. See [`docs/RELEASE-1.0.7.md`](docs/RELEASE-1.0.7.md).

### 1.0.3

DNS and AdGuard Home update for **MilkFlint2 1.0.3**. Set IPv4 DNS servers per network under **Network → VLANs & ports**, use routed DNS servers from the DNS page, and allow each VLAN to reach only its configured DNS servers on TCP/UDP 53. The image includes AdGuard Home **1.0.3** and its redesigned web interface. **Keep settings: ON** when upgrading from MilkFlint2 `1.0.0`–`1.0.2`; **OFF** (`sysupgrade -n`) from GL.iNet stock and official OpenWrt. See [`docs/RELEASE-1.0.3.md`](docs/RELEASE-1.0.3.md).

### 1.0.2

Performance, roaming, and USB sharing release for **MilkFlint2 1.0.2**. Software flow offload can keep Smart Queue download shaping, CAKE/`cake_mq` gets the fairness and GSO fixes, usteer-next-r5 keeps the pinned security checks, `bridger` plus the MT7531 FDB fix help multi-AP LAN roaming, and USB sharing can format a disk, pick a folder, add share accounts, and offer Time Machine. **Keep settings: ON** from `1.0.0` or `1.0.1`; **OFF** (`sysupgrade -n`) from GL.iNet stock, official OpenWrt, and older MilkFlint builds. See [`docs/RELEASE-1.0.2.md`](docs/RELEASE-1.0.2.md).

### 1.0.1

Stability, security, and polish release for **MilkFlint2 1.0.1**. Fixes the P0 **Live traffic** `rpcd` deadlock (with a new `check_rpcd_no_self_call()` CI guardrail), adds a dedicated **IoT Wi-Fi** page (`#/wifi-iot`, 2.4 / 5 GHz), ports all applicable **MilkFlint4 v3.2.2** UI/backend fixes, hardens security & edge cases across `device-control`, `ssh`, `usb-share`, `notifications`, `content-filtering`, `backup-reset`, `packages`, `upgrade`, `tailscale`, `vpn`, `adguardhome`, and `banip`, persists `/usr/share/GeoIP/` across upgrades, and fixes all 54-route crawl issues (custom VLAN DNS intercepts, `ecosia` SafeSearch, Home health-conflict links/AP gating/`mwan3` status, dynamic light `theme-color`). **Keep settings: ON** from `1.0.0`; **OFF** (`sysupgrade -n`) from GL.iNet stock, official OpenWrt, and older MilkFlint builds. See [`docs/RELEASE-1.0.1.md`](docs/RELEASE-1.0.1.md).

### 1.0.0

Initial **MilkFlint2 1.0.0** port for the **GL.iNet GL-MT6000 (Flint 2)** on pinned OpenWrt `main` (`dad8b7a1014e362f79dc80c8f76438d6b224a28b`, kernel **6.18**, `mt7915e` Wi‑Fi 6). Carries the Monokai milk React shell, VLANs & ports, Live traffic, Burrow VPN (AirVPN/Proton/IVPN/Mullvad/Nord/WireGuard), Tailscale, persistent AdGuard Home, banIP, Wi‑Fi Radar/DFS/Mesh, Smart Queue (CAKE, off by default), native `apk` package manager, opt-in LuCI App Launcher, USB 3.0 sharing, 2.5G WAN / PHY diagnostics, redacted diagnostics bundle, and Flint 2-only CI guardrails. **Keep settings: OFF** (`sysupgrade -n`) from GL.iNet stock, official OpenWrt, and older MilkFlint builds. Real GL-MT6000 hardware verification is pending before tagging `v1.0.0`. See [`docs/RELEASE-1.0.0.md`](docs/RELEASE-1.0.0.md).

<h2><img src="https://img.shields.io/badge/%E2%97%8F-fc9867?style=flat-square" alt=""> Install</h2>

### 1. Grab the image

From [Releases](https://github.com/REFFIXX/MilkFlint2/releases), download **only**:

```text
milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
```

Do **not** flash a factory / preloader image through GL.iNet recovery — leave the stock bootloader alone.

### 2. Flash (web UI — easiest)

**Keep settings: ON** from an earlier MilkFlint2. **Keep settings: OFF** when flashing from GL.iNet stock, official OpenWrt, or older MilkFlint builds.

| You’re on | Open | What to do |
|---|---|---|
| **GL.iNet stock** | LuCI → **System → Backup / Flash Firmware** | Upload the `.bin` · **uncheck** Keep settings · flash |
| **Official OpenWrt** | **System → Backup / Flash Firmware** | Upload the `.bin` · **uncheck** Keep settings · flash |
| **Older MilkFlint** | **System → Upgrade → Local Upgrade** | Upload the `.bin` · **uncheck** Keep settings · flash |

Wait **3–5 minutes**. The router reboots directly into the **Monokai milk** web UI.

### 3. Flash (SSH — optional)

**From GL.iNet stock** (`192.168.8.1`):

```sh
scp -O milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin root@192.168.8.1:/tmp/
ssh root@192.168.8.1
cat /tmp/sysinfo/board_name    # must print: glinet,gl-mt6000
sysupgrade -T /tmp/milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
sysupgrade -n /tmp/milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
```

**From Official OpenWrt or older MilkFlint (`192.168.1.1`):**

```sh
cat /tmp/sysinfo/board_name    # must print: glinet,gl-mt6000
sysupgrade -n /tmp/milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
```

SSH drops mid-flash — that’s normal. Wait **3–5 minutes**.

### 4. First boot

1. Connect WAN to `eth1` (2.5G) and cable your computer into any LAN port `lan1`–`lan5` (`lan1` is 2.5G; `lan2`–`lan5` are 1G).
2. Open `http://192.168.1.1` — it loads straight into the **Monokai milk** UI with an empty root password; follow the 4-step setup checklist or set a password under **System → Router access**.
3. Wi‑Fi starts off with a `GB` bootstrap country so 5 GHz can initialize; pick or confirm your country under **Networks & radios** before enabling 2.4 GHz or 5 GHz Wi‑Fi (GL-MT6000 is Wi‑Fi 6 dual-band; there is no 6 GHz radio).

### 5. Back to stock GL.iNet

Reset + power-on → recovery at `http://192.168.1.1` (PC at `192.168.1.2/24`) → vendor image from [dl.gl-inet.com](https://dl.gl-inet.com/).

<h2><img src="https://img.shields.io/badge/%E2%97%8F-78dce8?style=flat-square" alt=""> Support</h2>

* [Releases](https://github.com/REFFIXX/MilkFlint2/releases)  
* [Issues](https://github.com/REFFIXX/MilkFlint2/issues)  
* [OpenWrt Forum](https://forum.openwrt.org)  
* Upstream: [OpenWrt](https://openwrt.org)

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ab9df2?style=flat-square" alt=""> License</h2>

GPL-2.0 as OpenWrt / MilkFlint — see `COPYING` and `LICENSES/`.
