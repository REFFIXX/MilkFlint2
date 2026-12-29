# MilkFlint2 1.0.15

<p align="center"><img src="https://github.com/REFFIXX/MilkFlint2/raw/main/docs/media/readme/hero.svg" width="100%" alt="MilkFlint2. The Flint 2, unlocked."></p>

OpenWrt `main` · kernel **6.18.68** · GL.iNet GL-MT6000 (Flint 2) only · **Monokai milk** theme.

A hotfix for **Smart Queue**, with four wishes of yours in the same carton. Do you use Smart Queue? Then take this one. 🥛

## New

- **A live log in AdGuard Home.** See each lookup as it happens: which device, which site, and why it was blocked. Pause it, search it, or show only what was blocked.
- **An iPhone as your backup internet.** Plug it in, press **Use this iPhone** on **Internet → USB modem or phone**, tap **Trust** on the phone, and turn on Personal Hotspot. The pairing service is off until you do.
- **DNS servers you allow.** Content Filtering can block encrypted DNS and still let the servers through that you name, by name or by address.
- **Your own files stay.** In **Backup & Reset** you name files and folders of your own, and they come along in every backup and upgrade. OpenSSH's settings and keys stay by themselves.

## Fixed

- **Smart Queue works on the internet port.** When you turned it on, it started on `eth1`, a leftover example, and not on your internet line. Your line was not kept smooth, and the page did not say so.
- **The upgrade puts it right by itself.** Your speeds and the switch stay as you set them. A queue that you put on another port yourself is left alone.
- **Smart Queue tells you** when it runs on a port of your home network, where download and upload are the other way round.
- **Better channel advice in Nearby Networks.** It now adds up how loud the neighbours are, and not how many there are. So it no longer sends you to the channel with the loudest one. It also shows the three quietest places with their numbers.
- **Home shows the names of every Wi-Fi band.** On a small **Radios** card, 6 GHz looked as if it had no network.
- **A restart is quicker.** The service behind the Weekly Report and the alerts ends at once.

Smart Queue is off until you turn it on.

## Upgrade

- Open **System → Upgrade** and press the button.
- Keep settings from 1.0.0 up to 1.0.14. From stock or official OpenWrt, leave Keep settings off.

## On-router checks

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- With Smart Queue on, **More settings** on its page shows your internet port.

## Thank you 🥛

- [@stoli412](https://github.com/stoli412) for the live log and the allowed DNS servers
- [@MilesTEG1](https://github.com/MilesTEG1) for the iPhone and for your own files in an upgrade
- [oztech74l](https://forum.gl-inet.com/u/oztech74l) for spotting the empty 6 GHz row on Home
- [@MondayDecember](https://github.com/MondayDecember) for the channel advice, with the measurements and the formula

We make it AMAZE AMAZE, together.
