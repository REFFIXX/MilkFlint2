# MilkFlint2 1.0.14

<p align="center"><img src="https://github.com/REFFIXX/MilkFlint2/raw/main/docs/media/readme/hero.svg" width="100%" alt="MilkFlint2. The Flint 2, unlocked."></p>

OpenWrt `main` · kernel **6.18.68** · GL.iNet GL-MT6000 (Flint 2) only · **Monokai milk** theme.

A second internet line on any LAN port, four more wishes of yours in one carton, and a banIP that looks after itself. 🥛

## New

- **A second internet line on a LAN port.** Plug your second modem into any LAN port and press **Use as backup** under **Internet → Ports**. When the main line stops answering, the router moves to the second one by itself, and back when the main one works again. The second modem's own page opens from your home network all the time. **Back to LAN** undoes it.
- **A live log in AdGuard Home.** See each lookup as it happens: which device, which site, and why it was blocked. Pause it, search it, or show only what was blocked.
- **An iPhone as your backup internet.** Plug it in, press **Use this iPhone** on **Internet → USB modem or phone**, tap **Trust** on the phone, and turn on Personal Hotspot. The pairing service is off until you do.
- **DNS servers you allow.** Content Filtering can block encrypted DNS and still let the servers through that you name, by name or by address.
- **Your own files stay.** In **Backup & Reset** you name files and folders of your own, and they come along in every backup and upgrade. OpenSSH's settings and keys stay by themselves.

## Fixed

- **IPv6 works together with Multi-WAN.** With Multi-WAN or a backup line on, devices at home had no IPv6 to the internet.
- **banIP repairs itself.** When a start was cut off, only some of its lists were in the firewall, and the page said that all was well. The router now sees that and loads them again.
- **Better channel advice in Nearby Networks.** It now adds up how loud the neighbours are, and not how many there are. So it no longer sends you to the channel with the loudest one. It also shows the three quietest places with their numbers.
- **Home shows the names of every Wi-Fi band.** On a small **Radios** card, the last band could look as if it had no network.
- **Smart Queue tells you** when it runs on a port of your home network, where download and upload are the other way round.
- **A restart is quicker.** The service behind the Weekly Report and the alerts ends at once.

## Upgrade

- Open **System → Upgrade** and press the button.
- Keep settings from 1.0.0 up to 1.0.13. From stock, official OpenWrt, or an older MilkFlint, leave Keep settings off.

## On-router checks

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.

## Thank you 🥛

- **cook4015**, for the second internet line on a LAN port, and for showing us what was missing
- [@MilesTEG1](https://github.com/MilesTEG1), for the iPhone and for your own files in an upgrade
- [@stoli412](https://github.com/stoli412), for the live log and the allowed DNS servers
- [oztech74l](https://forum.gl-inet.com/u/oztech74l), for spotting the empty Wi-Fi row on Home
- [@MondayDecember](https://github.com/MondayDecember), for the channel advice, with the measurements and the formula
