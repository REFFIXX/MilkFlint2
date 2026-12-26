<p align="center">
  <img src="milkflint/logo.svg" width="140" alt="MilkFlint2: a flint, half full of milk">
</p>

<h1 align="center">MilkFlint2</h1>

<p align="center">
  <strong>The Flint 2, unlocked.</strong><br>
  Stock OpenWrt <code>main</code>, a UI you will enjoy, and everything your home network needs.<br>
  <code>GL-MT6000</code> · Wi‑Fi 6 · dual 2.5G · <strong>kernel 6.18</strong> · Monokai milk
</p>

<p align="center">
  <a href="https://milkflint.dk/demo2/"><img src="https://img.shields.io/badge/live%20demo-try%20it%20now-a9dc76?style=flat-square&labelColor=2d2a2e" alt="Live demo"></a>
  <a href="https://milkflint.dk"><img src="https://img.shields.io/badge/website-milkflint.dk-ff6188?style=flat-square&labelColor=2d2a2e" alt="milkflint.dk"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/device-GL--MT6000-fc9867?style=flat-square&labelColor=2d2a2e" alt="GL-MT6000"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/kernel-6.18-78dce8?style=flat-square&labelColor=2d2a2e" alt="Kernel 6.18"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/Wi--Fi-6%20dual--band-ab9df2?style=flat-square&labelColor=2d2a2e" alt="Wi-Fi 6"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/ports-2x%202.5G-ffd866?style=flat-square&labelColor=2d2a2e" alt="Two 2.5G ports"></a>
  <a href="https://openwrt.org"><img src="https://img.shields.io/badge/base-OpenWrt%20main-fc9867?style=flat-square&labelColor=2d2a2e" alt="OpenWrt main"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/releases"><img src="https://img.shields.io/badge/theme-Monokai%20milk-ff6188?style=flat-square&labelColor=2d2a2e" alt="Monokai milk"></a>
</p>

<p align="center">
  <a href="https://milkflint.dk/demo2/"><img src="docs/media/readme/live-traffic.png" width="860" alt="Live Traffic in MilkFlint2: a 3D globe and the devices at home"></a>
</p>

<p align="center"><b><a href="https://milkflint.dk/demo2/">▶ Try the live demo</a></b> · <a href="https://github.com/REFFIXX/MilkFlint2/releases">Download</a> · <a href="https://github.com/REFFIXX/MilkFlint2/wiki">Wiki</a></p>

---

**MilkFlint2 1.0.8** is open-source firmware for the **GL.iNet Flint 2 (`GL-MT6000`)**, and only for that router. It is stock **OpenWrt `main`** with open Wi‑Fi drivers and a fast web UI for everything you do every day. No account, no cloud, and full LuCI when you want it.

Have a **Flint 4**? Its sister is **[MilkFlint4](https://github.com/REFFIXX/MilkFlint4)**: the same UI, the same OpenWrt, and the same fixes.

> [!IMPORTANT]
> **From an earlier MilkFlint2:** leave **Keep settings** on.
> **From GL.iNet stock or official OpenWrt:** turn **Keep settings** off (or run `sysupgrade -n`).
> Real GL-MT6000 hardware verification is still pending.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-a9dc76?style=flat-square" alt=""> Live demo</h2>

Click around in the real UI at **[milkflint.dk/demo2](https://milkflint.dk/demo2/)**. No login and no router needed.

<table>
  <tr>
    <td width="50%"><a href="https://milkflint.dk/demo2/#/dashboard"><img src="docs/media/readme/home.png" alt="Home: ping, internet, Wi-Fi, and devices"></a></td>
    <td width="50%"><a href="https://milkflint.dk/demo2/#/vlans"><img src="docs/media/readme/vlans.png" alt="VLANs and Ports: a map of the sockets on the router"></a></td>
  </tr>
</table>

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ff6188?style=flat-square" alt=""> Features</h2>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><b>🛟 You can’t lock yourself out</b><br>
      A change that cuts you off <b>goes back by itself</b> after about a minute. The firewall shows what a change does before you save it, and snapshots take you back to settings that worked.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🌍 See your network live</b><br>
      <b>Live Traffic</b> draws every connection on a <b>3D globe</b>, with filters, speeds, and replay. The world map and the country data are on the router, so nothing is sent away.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>📱 A page for every device</b><br>
      Its data use, blocked sites, a <b>speed limit</b>, pause, its own <b>icon</b>, and the VPN on or off for only that device. Schedules and daily limits are in <b>Device Control</b>.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🔔 It tells you first</b><br>
      <b>Alerts on your phone</b> for a new device, internet down, an attack blocked, or new firmware. A <b>Weekly Report</b> of data, outages, and blocked threats stays on the router.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>🔐 VPN without the pain</b><br>
      <b>Burrow VPN</b> for ProtonVPN, Mullvad, NordVPN, AirVPN, IVPN, and WireGuard. Kill switch, server rotation, and a VPN for each device or VLAN. <b>AmneziaWG</b> for networks that block VPNs, <b>Tailscale</b>, and <b>Cloudflare Tunnel</b>.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🛡️ Block the bad stuff</b><br>
      <b>AdGuard Home</b> with history that survives a restart, <b>Content Filtering</b> of apps and sites for each person, and <b>banIP</b> on every internet line.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>📡 Wi‑Fi 6 and mesh</b><br>
      2.4 and 5 GHz on the open <code>mt7915e</code> driver. Guest and IoT networks, a radar of nearby networks, DFS scan, roaming (802.11r/k/v and <code>usteer</code>), and <code>mesh11sd</code>.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🎮 Low ping under load</b><br>
      <b>Smart Queue</b> (CAKE) measures your line and suggests the limits, so a big download does not ruin a game. <b>Network Quality</b> gives your line a score, and <b>iPerf3</b> tests the speed at home.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>🔀 VLANs you can understand</b><br>
      A map of the real sockets on the router. Click a port or a Wi‑Fi name into a network, give it its own DNS, and keep guests and <b>IoT</b> away from the rest.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🌐 Always online</b><br>
      <b>Multi‑WAN</b> moves to the next line when one fails. A <b>USB modem or a phone</b> can be the backup.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><b>💾 Your own small NAS</b><br>
      Share a USB disk with people and rights, back up a Mac with <b>Time Machine</b>, or play films on the TV. Format as ext4 or exFAT, and eject safely.</p>
    </td>
    <td width="50%" valign="top">
      <p><b>🔧 Look under the hood</b><br>
      Ping, trace, DNS, and route tools, health of the 2.5G ports, a check for settings that work against each other, and a support file without your passwords.</p>
    </td>
  </tr>
</table>

**Monokai milk** from the first start, with Honey milk, Plain milk, Moss, and Minimamilk one click away. Press `Ctrl+K` to find any page. **Why?** explains the choices that matter. Sharing, blocking, VPN, and Smart Queue stay **off until you turn them on**.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-fc9867?style=flat-square" alt=""> Hardware</h2>

<table>
  <tr>
    <td width="170" align="center" valign="middle"><b>Processor</b></td>
    <td>MediaTek MT7986A (Filogic 830), 4 × Arm Cortex‑A53 at 2.0 GHz</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Memory</b></td>
    <td>1 GB DDR4 · 8 GB eMMC</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Wi‑Fi 6</b></td>
    <td>2.4 GHz up to 1148 Mbit/s · 5 GHz up to 4804 Mbit/s, with 160 MHz channels</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>2.5G</b></td>
    <td><b>WAN</b> (<code>eth1</code>) and <b>LAN 1</b></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>1G</b></td>
    <td><b>LAN 2–5</b></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>USB</b></td>
    <td>One USB 3.0 port, for a disk, a modem, or a phone</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Cooling</b></td>
    <td>No fan, no noise</td>
  </tr>
</table>

Speeds are the maximum that GL.iNet gives for each band.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-78dce8?style=flat-square" alt=""> What’s in the image</h2>

<table>
  <tr>
    <td width="170" align="center" valign="middle"><b>Base</b></td>
    <td>Stock <b>OpenWrt <code>main</code></b>, kernel <b>6.18</b>, <code>glinet_gl-mt6000</code>. Open Wi‑Fi drivers</td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>UI</b></td>
    <td><code>milkflint-ui</code>, <code>luci</code>, <code>luci-ssl</code>, <code>luci-theme-footstrap</code>, <code>uhttpd-mod-ucode</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Wi‑Fi &amp; mesh</b></td>
    <td><code>kmod-mt7915e</code>, <code>wpad-mbedtls</code>, <code>usteer</code>, <code>mesh11sd</code>, <code>vxlan</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>Network</b></td>
    <td><code>mwan3</code>, <code>sqm-scripts</code>, <code>miniupnpd-nftables</code>, <code>nlbwmon</code>, <code>ddns-scripts</code>, <code>gre</code>, <code>kmod-nft-tproxy</code>, <code>kmod-nft-socket</code>, <code>kmod-tcp-bbr</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>DNS &amp; blocking</b></td>
    <td><code>adguardhome</code>, <code>dnsproxy</code>, <code>dnsmasq-full</code> (<code>nftset</code>), <code>banip</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>VPN</b></td>
    <td><code>burrow</code> with <code>airvpn</code>, <code>proton</code>, <code>ivpn</code>, <code>mullvad</code>, <code>nord</code>, <code>wireguard</code> · <code>kmod-wireguard</code>, <code>kmod-amneziawg</code>, <code>tailscale</code></td>
  </tr>
  <tr>
    <td width="170" align="center" valign="middle"><b>USB</b></td>
    <td><code>samba4-server</code>, <code>minidlna</code>, <code>wsdd2</code>, <code>nfs-kernel-server</code>, ext4 / exFAT / NTFS3 / FAT, <code>uqmi</code>, <code>umbim</code>, <code>usb-modeswitch</code></td>
  </tr>
</table>

More is one click away in **Software & Packages** (`apk`).

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ab9df2?style=flat-square" alt=""> Tested before every release</h2>

A release goes out only after it passes all of these:

- **Two virtual routers.** One turns every feature on, upgrades, and checks that your settings still work. The other gets a clean flash and a power cut.
- **Real packets** through the firewall, Device Control, and the VPN, to see what gets through and what does not.
- **The image itself**, to see that no package is missing.

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ffd866?style=flat-square" alt=""> Releases</h2>

### 1.0.8

**Everything from MilkFlint4 3.2.7 and 3.2.8 that fits the Flint 2.** Undo by itself, a page with an **icon** and a **speed limit** for each device, alerts on your phone, a Weekly Report, a Smart Queue that measures your line, and an **iPerf3** server. A new USB Sharing, a USB modem as backup, Cloudflare Tunnel, AmneziaWG, banIP 2.0.1, and a clearer Burrow VPN page. **Fixed:** devices could go around a working VPN with the kill switch off, Data Usage counted far too much, and Content Filtering did not block most apps. **Keep settings from 1.0.0 through 1.0.3**, and make your USB shares again after the upgrade. See the [1.0.8 release notes](docs/RELEASE-1.0.8.md).

### 1.0.3

DNS servers for each network on **VLANs & ports**, and AdGuard Home 1.0.3 with its redesigned interface. See the [1.0.3 release notes](docs/RELEASE-1.0.3.md).

### 1.0.2

Fairer Smart Queue, better roaming between access points, and disk format, accounts, and Time Machine for USB. See the [1.0.2 release notes](docs/RELEASE-1.0.2.md).

Older versions: [release notes](https://github.com/REFFIXX/MilkFlint2/tree/main/docs) and [Releases](https://github.com/REFFIXX/MilkFlint2/releases).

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

<h2><img src="https://img.shields.io/badge/%E2%97%8F-78dce8?style=flat-square" alt=""> Help</h2>

* [Wiki](https://github.com/REFFIXX/MilkFlint2/wiki): how to set things up, step by step
* [Issues](https://github.com/REFFIXX/MilkFlint2/issues): bugs and ideas
* [milkflint.dk](https://milkflint.dk/) · [GL.iNet forum](https://forum.gl-inet.com) · [OpenWrt forum](https://forum.openwrt.org)

<h2><img src="https://img.shields.io/badge/%E2%97%8F-ab9df2?style=flat-square" alt=""> License</h2>

GPL-2.0, as OpenWrt. See `COPYING` and `LICENSES/`. MilkFlint2 is a community project, and not made by GL.iNet.
