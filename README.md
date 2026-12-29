> [!IMPORTANT]
> **MilkFlint2 is now [LinkWRT](https://github.com/REFFIXX/LinkWRT).** The same firmware with a more professional name and look, and one home for all five routers. New versions come only there.
>
> **Your settings come along.** Get the `sysupgrade.bin` for your Flint 2 from [LinkWRT 4.0.0](https://github.com/REFFIXX/LinkWRT/releases/tag/v4.0.0-gl-mt6000), open **System → Upgrade**, choose the file, and leave Keep settings on. Everything here stays online.

<p align="center">
  <a href="https://milkflint.dk/demo2/"><img src="docs/media/readme/hero.svg" width="100%" alt="MilkFlint2. The Flint 2, unlocked. For the GL-MT6000: Wi-Fi 6, two 2.5G ports, kernel 6.18."></a>
</p>

<p align="center">
  <b>Stock OpenWrt, a UI you will enjoy, and everything your home network needs.</b><br>
  No account. No cloud. Full LuCI when you want it.
</p>

<p align="center">
  <a href="https://github.com/REFFIXX/MilkFlint2/releases/latest"><img src="https://img.shields.io/github/v/release/REFFIXX/MilkFlint2?label=release&color=ff6188&style=flat-square&labelColor=2d2a2e" alt="Latest release"></a>
  <a href="https://github.com/REFFIXX/MilkFlint2/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/REFFIXX/MilkFlint2/check.yml?branch=main&label=checks&style=flat-square&labelColor=2d2a2e" alt="Checks"></a>
  <a href="https://openwrt.org"><img src="https://img.shields.io/badge/base-OpenWrt%20main-78dce8?style=flat-square&labelColor=2d2a2e" alt="OpenWrt main"></a>
  <a href="https://milkflint.dk/demo2/"><img src="https://img.shields.io/badge/live%20demo-try%20it-a9dc76?style=flat-square&labelColor=2d2a2e" alt="Live demo"></a>
  <a href="https://milkflint.dk"><img src="https://img.shields.io/badge/website-milkflint.dk-ab9df2?style=flat-square&labelColor=2d2a2e" alt="milkflint.dk"></a>
</p>

<p align="center">
  <b><a href="https://milkflint.dk/demo2/">▶ Try the live demo</a></b> &nbsp;·&nbsp;
  <a href="https://github.com/REFFIXX/MilkFlint2/releases/latest">Download</a> &nbsp;·&nbsp;
  <a href="#-install">Install</a> &nbsp;·&nbsp;
  <a href="https://github.com/REFFIXX/MilkFlint2/wiki">Wiki</a> &nbsp;·&nbsp;
  <a href="https://github.com/REFFIXX/MilkFlint2/wiki/FAQ">FAQ</a>
</p>

<p align="center">
  <a href="https://milkflint.dk/demo2/#/traffic-flow"><img src="docs/media/readme/live-traffic-loop.webp" width="100%" alt="Live Traffic in MilkFlint2: connections move over a 3D globe and through the router to each device"></a><br>
  <sub><b>Live Traffic</b>, from the demo. Turn the globe, click a country, or replay the last 10 minutes.</sub>
</p>

**MilkFlint2 1.0.15** is open-source firmware for the **GL.iNet Flint 2 (`GL-MT6000`)**, and only for that router. It is **OpenWrt `main`** with open Wi‑Fi drivers and a fast web UI for everything you do every day.

> [!IMPORTANT]
> **From an earlier MilkFlint2:** leave **Keep settings** on.
> **From GL.iNet stock or official OpenWrt:** turn **Keep settings** off (or run `sysupgrade -n`).

Have a **Flint 4**? Its sister is **[MilkFlint4](https://github.com/REFFIXX/MilkFlint4)**: the same UI, the same OpenWrt, and the same fixes.

## ![](https://img.shields.io/badge/%E2%97%8F-a9dc76?style=flat-square) Take a look

Every picture opens that page in the **[live demo](https://milkflint.dk/demo2/)**. No login and no router needed.

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/dashboard"><img src="docs/media/readme/home.webp" alt="Home: ping, internet, Wi‑Fi, and devices at a glance"></a><br><sub><b>Home</b> · ping, internet, Wi‑Fi, and devices at a glance</sub></td>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/vlans"><img src="docs/media/readme/vlans.webp" alt="VLANs &amp; Ports: a map of the real sockets"></a><br><sub><b>VLANs &amp; Ports</b> · a map of the real sockets</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/clients"><img src="docs/media/readme/device.webp" alt="A page for each device: data, speed limit, pause, and VPN"></a><br><sub><b>A page for each device</b> · data, speed limit, pause, and VPN</sub></td>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/network-quality"><img src="docs/media/readme/network-quality.webp" alt="Network Quality: a score for your line, all day"></a><br><sub><b>Network Quality</b> · a score for your line, all day</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/burrow-vpn"><img src="docs/media/readme/burrow-vpn.webp" alt="Burrow VPN: your tunnels, with a kill switch"></a><br><sub><b>Burrow VPN</b> · your tunnels, with a kill switch</sub></td>
    <td width="50%" valign="top"><a href="https://milkflint.dk/demo2/#/usb-share"><img src="docs/media/readme/usb-share.webp" alt="USB Sharing: a small NAS with people and rights"></a><br><sub><b>USB Sharing</b> · a small NAS with people and rights</sub></td>
  </tr>
</table>

## ![](https://img.shields.io/badge/%E2%97%8F-ff6188?style=flat-square) Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🛟 You can’t lock yourself out</h3>
      A change that cuts you off <b>goes back by itself</b> after about a minute. The firewall shows what a change does before you save it, and snapshots take you back to settings that worked.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/First-Setup">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🌍 See your network live</h3>
      <b>Live Traffic</b> draws every connection on a <b>3D globe</b> or a <b>flat map</b>, with filters, speeds, and replay. The world map and the country data are on the router, so nothing is sent away.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Speed-and-Latency">Guide →</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📱 A page for every device</h3>
      Its data use, blocked sites, a <b>speed limit</b>, pause, its own <b>icon</b>, and the VPN on or off for only that device. Bedtimes and daily limits are in <b>Device Control</b>.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Devices-and-Alerts">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🔔 It tells you first</h3>
      <b>Alerts on your phone</b> for a new device, internet down, an attack blocked, or new firmware. A <b>Weekly Report</b> of data, outages, and blocked threats stays on the router.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Devices-and-Alerts">Guide →</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔐 VPN without the pain</h3>
      <b>Burrow VPN</b> for ProtonVPN, Mullvad, NordVPN, AirVPN, IVPN, and WireGuard, with a kill switch and server rotation. <b>AmneziaWG</b> for networks that block VPNs, <b>Tailscale</b>, and <b>Cloudflare Tunnel</b>.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/VPN-and-Remote-Access">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Block the bad stuff</h3>
      <b>AdGuard Home</b> with history that survives a restart, <b>Content Filtering</b> of apps and sites for each person, and <b>banIP</b> on every internet line.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Blocking-and-Parental-Control">Guide →</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📡 Wi‑Fi 6 and mesh</h3>
      2.4 and 5 GHz on the open <code>mt7915e</code> driver. Guest and IoT networks, a radar of nearby networks, DFS scan, roaming (802.11r/k/v and <code>usteer</code>), and <code>mesh11sd</code>.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Wi-Fi">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🎮 Low ping under load</h3>
      <b>Smart Queue</b> (CAKE) measures your line and suggests the limits, so a big download does not ruin a game. <b>Network Quality</b> scores your line, and <b>iPerf3</b> tests the speed at home.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Speed-and-Latency">Guide →</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔀 VLANs you can understand</h3>
      Click a port or a Wi‑Fi name into a network on a map of the router, give it its own DNS, and keep guests and <b>IoT</b> away from the rest.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Guests,-IoT,-and-VLANs">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🌐 Always online</h3>
      <b>Multi‑WAN</b> moves to the next line when one fails. A <b>USB modem or an Android phone</b> can be the backup.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Backup-Internet">Guide →</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>💾 Your own small NAS</h3>
      Share a USB disk with people and rights, back up a Mac with <b>Time Machine</b>, or play films on the TV. Format as ext4 or exFAT, and eject safely.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/USB-Sharing">Guide →</a>
    </td>
    <td width="50%" valign="top">
      <h3>🔧 Look under the hood</h3>
      Ping, trace, DNS, and route tools, health of the 2.5G ports, a check for settings that work against each other, and a support file without your passwords.<br><br><a href="https://github.com/REFFIXX/MilkFlint2/wiki/Every-Page">Guide →</a>
    </td>
  </tr>
</table>

**Made to be smooth.** Monokai milk from the first start, with Honey milk, Plain milk, Moss, and Minimamilk one click away, in light and dark. Press `Ctrl+K` to find any page. **Why?** explains the choices that matter.

**Quiet by default.** Wi‑Fi, sharing, blocking, VPN, and Smart Queue stay **off until you turn them on**.

## ![](https://img.shields.io/badge/%E2%97%8F-fc9867?style=flat-square) Install

**1. Download** the file that ends in `sysupgrade.bin` from the [latest release](https://github.com/REFFIXX/MilkFlint2/releases/latest):

```text
milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
```

Do **not** use the factory image or a preloader, and leave the stock bootloader alone.

**2. Flash** it from the web page of the router:

| You have now | Open | Keep settings |
|---|---|---|
| **GL.iNet stock** | LuCI → **System → Backup / Flash Firmware** | **Off** |
| **Official OpenWrt** | **System → Backup / Flash Firmware** | **Off** |
| **An older MilkFlint, before MilkFlint2** | **System → Upgrade** | **Off** |
| **MilkFlint2** | **System → Upgrade** | **On** |

Wait **3–5 minutes**, and do not unplug the router.

**3. Open** `http://192.168.1.1` with a cable in a LAN port. There is no password yet: a short checklist helps you set one, and then your Wi‑Fi country, name, and password.

<details>
<summary><b>Flash with SSH</b></summary>

From GL.iNet stock (`192.168.8.1`). On official OpenWrt or an older MilkFlint, use `192.168.1.1`.

```sh
scp -O milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin root@192.168.8.1:/tmp/
ssh root@192.168.8.1
cat /tmp/sysinfo/board_name    # must print: glinet,gl-mt6000
sysupgrade -T /tmp/milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
sysupgrade -n /tmp/milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin
```

`-T` only tests the file. `-n` erases the settings. The connection stops during the flash. That is normal.

</details>

<details>
<summary><b>Back to GL.iNet firmware</b></summary>

1. Give your computer the address `192.168.1.2`, mask `255.255.255.0`.
2. Hold **Reset** while you connect the power, until the recovery page answers.
3. Open `http://192.168.1.1`, and upload the firmware from [dl.gl-inet.com](https://dl.gl-inet.com/).

</details>

More help: [Install](https://github.com/REFFIXX/MilkFlint2/wiki/Install) · [First Setup](https://github.com/REFFIXX/MilkFlint2/wiki/First-Setup) · [Troubleshooting](https://github.com/REFFIXX/MilkFlint2/wiki/Troubleshooting)

## ![](https://img.shields.io/badge/%E2%97%8F-78dce8?style=flat-square) The router

| | GL.iNet Flint 2 (`GL-MT6000`) |
|---|---|
| **Processor** | MediaTek MT7986A (Filogic 830), 4 × Arm Cortex‑A53 at 2.0 GHz |
| **Memory** | 1 GB DDR4 · 8 GB eMMC |
| **Wi‑Fi 6** | 2.4 GHz up to 1148 Mbit/s · 5 GHz up to 4804 Mbit/s, with 160 MHz channels |
| **2.5G ports** | **WAN** (`eth1`) and **LAN 1** |
| **1G ports** | **LAN 2–5** |
| **USB** | One USB 3.0 port, for a disk, a modem, or a phone |
| **Cooling** | No fan, no noise |

<sub>Wi‑Fi speeds are the maximum that GL.iNet gives for each band.</sub>

<details>
<summary><b>What’s in the image</b></summary>
<br>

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

</details>

## ![](https://img.shields.io/badge/%E2%97%8F-ab9df2?style=flat-square) Tested before every release

A release goes out only after it passes all of these:

- **Two virtual routers.** One turns every feature on, upgrades, and checks that your settings still work. The other gets a clean flash and a power cut.
- **Real packets** through the firewall, Device Control, and the VPN, to see what gets through and what does not.
- **The image itself**, to see that no package is missing.

## ![](https://img.shields.io/badge/%E2%97%8F-ffd866?style=flat-square) Releases

### 1.0.15

What is new in MilkFlint4 3.2.13, for the Flint 2. See [`docs/RELEASE-1.0.15.md`](docs/RELEASE-1.0.15.md).

### 1.0.14

**New:** a **second internet line** on any LAN port, which takes over by itself. A **live log** in AdGuard Home. **An iPhone** as your backup internet. **DNS servers you allow** while all other encrypted DNS is blocked. **Your own files** stay through an upgrade. **Fixed:** **IPv6** works together with Multi-WAN. **banIP** loads its lists again after a start that was cut off. Better **channel advice**, and **Home** shows the names of every Wi-Fi band. See the [1.0.14 release notes](docs/RELEASE-1.0.14.md).

### 1.0.13

**New:** **Upgrade** finds and gets the newest version with one button. **Internet from another Wi-Fi**, also as a backup for the cable. **Eight guest and IoT networks**, each with its own VLAN and roaming. The **Terminal** shows the icons of your prompt. **Packages from a file** come back after an upgrade. **Fixed:** one port can carry Main and a VLAN, and Live Traffic shows the real speed with hardware offload on. See the [1.0.13 release notes](docs/RELEASE-1.0.13.md).

### 1.0.11

**New:** a **Terminal** in the browser, a flat **2D map** in **Live Traffic** that can fill the window, **History** of every change of your settings with a way back, and **Why Is It Slow?**, which gives one answer. **Keep settings from 1.0.0 through 1.0.10.** See the [1.0.11 release notes](docs/RELEASE-1.0.11.md).

### 1.0.10

**Fixed:** a **theme** that you made yourself stays after a reload. **VLANs** never leave a port or a Wi-Fi without a network. A device whose name has a `_` can be saved. A name with a hidden second line is refused everywhere. **Keep settings from 1.0.0 through 1.0.9.** See the [1.0.10 release notes](docs/RELEASE-1.0.10.md).

### 1.0.9

**New:** **Mesh** works with or without a cable, and a **live map** shows your routers and how strong each link is. **Wi-Fi Roaming** moves a phone with a weak signal, and the phone stays online. The whole UI is **calmer**: names and controls first, explanations behind a small **?**, and **Wi-Fi Driver** is new from the ground up. The **packages** that you installed come back after an upgrade, from the next one on. **Languages** for LuCI. **Keep settings from 1.0.0 through 1.0.8.** See the [1.0.9 release notes](docs/RELEASE-1.0.9.md).

### 1.0.8

**Everything from MilkFlint4 3.2.7 and 3.2.8 that fits the Flint 2.** Undo by itself, a page with an **icon** and a **speed limit** for each device, alerts on your phone, a Weekly Report, a Smart Queue that measures your line, and an **iPerf3** server. A new USB Sharing, a USB modem as backup, Cloudflare Tunnel, AmneziaWG, banIP 2.0.1, and a clearer Burrow VPN page. **Fixed:** devices could go around a working VPN with the kill switch off, Data Usage counted far too much, and Content Filtering did not block most apps. **Keep settings from 1.0.0 through 1.0.3**, and make your USB shares again after the upgrade. See the [1.0.8 release notes](docs/RELEASE-1.0.8.md).

### 1.0.3

DNS servers for each network on **VLANs & ports**, and AdGuard Home 1.0.3 with its redesigned interface. See the [1.0.3 release notes](docs/RELEASE-1.0.3.md).

All downloads are in [Releases](https://github.com/REFFIXX/MilkFlint2/releases).

## ![](https://img.shields.io/badge/%E2%97%8F-a9dc76?style=flat-square) Help and links

| | |
|---|---|
| **[Wiki](https://github.com/REFFIXX/MilkFlint2/wiki)** | How to set things up, step by step |
| **[FAQ](https://github.com/REFFIXX/MilkFlint2/wiki/FAQ)** | Short answers to common questions |
| **[Every Page](https://github.com/REFFIXX/MilkFlint2/wiki/Every-Page)** | What each page does, with a link to try it |
| **[Issues](https://github.com/REFFIXX/MilkFlint2/issues)** · **[Discussions](https://github.com/REFFIXX/MilkFlint2/discussions)** | Bugs, ideas, and questions |
| **[GL.iNet forum](https://forum.gl-inet.com)** · **[OpenWrt forum](https://forum.openwrt.org)** | The communities around the router and the base |

## ![](https://img.shields.io/badge/%E2%97%8F-ff6188?style=flat-square) License

GPL-2.0, as OpenWrt. See `COPYING` and `LICENSES/`.

## ![](https://img.shields.io/badge/%E2%97%8F-a9dc76?style=flat-square) Want to help?

- ⭐ **Star the repo**, so that more people find it.
- 💬 **[Open an issue](https://github.com/REFFIXX/MilkFlint2/issues)** and tell us what works on your router, and what does not.
- 🧈 Have a Flint 4? You can have the whole thing **today**: [MilkFlint4](https://github.com/REFFIXX/MilkFlint4). Any other router with OpenWrt: [MilkUI](https://github.com/REFFIXX/MilkUI)

<br>

<p align="center">
  <b>Smooth. Milky. AMAZE AMAZE.</b><br>
  <sub>MilkFlint2 is a community project for <a href="https://openwrt.org">OpenWrt</a>, and not made by GL.iNet or the OpenWrt project.</sub>
</p>
