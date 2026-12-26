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

**MilkFlint2 1.0.7** is open-source firmware for the **GL.iNet Flint 2 (`GL-MT6000`)**: stock **OpenWrt `main`** with kernel **6.18**, the upstream Wi‑Fi driver, and a fast **Monokai milk** web UI for everything you do every day.

It is the sister of **[MilkFlint4](https://github.com/REFFIXX/MilkFlint4)** for the Flint 4. Both have the same UI, the same OpenWrt, and the same fixes. A new MilkFlint4 release comes here too, with everything that the Flint 2 has the hardware for.

> [!IMPORTANT]
> **From an earlier MilkFlint2:** leave **Keep settings** on.
> **From GL.iNet stock or official OpenWrt:** turn **Keep settings** off (or run `sysupgrade -n`).
> Real GL-MT6000 hardware verification is still pending.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ff6188?style=flat-square" alt=""> Features</h2>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><b>Safe to change</b><br>
      <b>Undo by itself</b>: a change that locks you out goes back after about a minute. Change previews for the firewall, snapshots of your settings, and a check for settings that work against each other.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>Every device has a page</b><br>
      Its data use and blocked sites, a <b>speed limit</b>, pause, and the VPN on or off for only that device. Schedules and daily limits in <b>Device control</b>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>Know what happens</b><br>
      <b>Alerts on your phone</b> for a new device, internet down, an attack blocked, or new firmware. A <b>Weekly Report</b>, <b>Data Usage</b>, and <b>Live Traffic</b> with a 3D globe and replay.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>Wi‑Fi 6 and Mesh</b><br>
      2.4 GHz and 5 GHz on the stock <code>mt7915e</code> driver. Guest and IoT networks, nearby-network radar, DFS scan, roaming (802.11r/k/v and <code>usteer</code>), and <code>mesh11sd</code>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>VPN</b><br>
      <b>Burrow VPN</b> for AirVPN, ProtonVPN, IVPN, Mullvad, NordVPN, and WireGuard. <b>AmneziaWG</b> for networks that block VPNs. Kill switch, a VPN for each device or VLAN, <b>Tailscale</b>, and <b>Cloudflare Tunnel</b>.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>Blocking</b><br>
      <b>AdGuard Home</b> with lists and history that survive a restart, <b>Content filtering</b> for each person, and <b>banIP 2.0.1</b> on every internet line.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>Internet and ports</b><br>
      <b>VLANs &amp; ports</b>, <b>Multi-WAN</b>, a <b>USB modem or phone</b> as backup, and <b>Smart Queue</b> (CAKE) that measures your line and suggests the limits. Health of the 2.5G ports.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>USB 3.0 storage</b><br>
      Share a disk with its own people and rights, use it for <b>Time Machine</b>, or show films on a TV. Format as ext4 or exFAT, and eject safely.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><b>Monokai milk web UI</b><br>
      At <code>/</code> from the first start · <code>Ctrl+K</code> search · <b>Software &amp; Packages</b> (<code>apk</code>) · <b>Why?</b> help where a choice matters · more themes one click away · full LuCI when you turn it on. Sharing, blocking, VPN, and Smart Queue stay <b>off until you turn them on</b>.</p>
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

**Everything from MilkFlint4 3.2.7 that fits the Flint 2.** Undo by itself, a page and a speed limit for each device, alerts on your phone, a Weekly Report, and a Smart Queue that measures your line. A new USB Sharing, a USB modem as backup, Cloudflare Tunnel, AmneziaWG, and banIP 2.0.1. **Fixed:** devices could go around a working VPN with the kill switch off, and Data Usage counted far too much. **Keep settings from 1.0.0 through 1.0.3**, and make your USB shares again after the upgrade. See the [1.0.7 release notes](docs/RELEASE-1.0.7.md).

### 1.0.3

DNS servers for each network on **VLANs & ports**, and AdGuard Home 1.0.3 with its redesigned interface. See the [1.0.3 release notes](docs/RELEASE-1.0.3.md).

### 1.0.2

Fairer Smart Queue, better roaming between access points, and disk format, accounts, and Time Machine for USB. See the [1.0.2 release notes](docs/RELEASE-1.0.2.md).

### 1.0.1

Fixes a freeze on Live Traffic, adds IoT Wi-Fi, and hardens the router's services. See the [1.0.1 release notes](docs/RELEASE-1.0.1.md).

### 1.0.0

The first MilkFlint2. See the [1.0.0 release notes](docs/RELEASE-1.0.0.md).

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
