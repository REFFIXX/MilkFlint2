# MilkFlint2 1.0.10

<p align="center"><img src="https://github.com/REFFIXX/MilkFlint2/raw/main/docs/media/readme/hero.svg" width="100%" alt="MilkFlint2, with its new logo: a smiling milk drop with a 2 in it"></p>

OpenWrt `main` · kernel **6.18.68** · GL.iNet GL-MT6000 (Flint 2) only · **Monokai milk** theme.

A new logo, and the bug round: what you told us, and what a lot of random testing found.

**In short**

- **A new logo**: the smiling milk drop.
- **Your own theme stays** after a reload.
- **VLANs** never leave a port or a Wi-Fi without a network.
- **Multi-WAN** uses a line again after a short break.
- **Safer**: a name with a hidden second line is refused everywhere.

## A new logo

<p align="center"><img src="https://github.com/REFFIXX/MilkFlint2/raw/main/docs/media/readme/logo.svg" height="150" alt="The new logo: a smiling milk drop with a 2 in it"></p>

Say hello to the drop. It is half full of milk, it smiles, and it wears the number of your router. You see it in the menu, on the login page, and on the tab of your browser.

## Fixed

### Themes and devices

- A theme that you made yourself fell back to Monokai milk after a reload or a new login.
- A device whose own name has a `_` in it can be saved.
- A device with an address set on itself is listed while its cable is in, also when it only talks to other devices at home.
- **Packages**: long descriptions wrap, so the table does not scroll sideways.
- **Edit Home**: a widget that is on Home already has a clear mark.

### VLANs

- A port that carried only tagged VLANs was in no network after they were deleted. Now it goes back to your home network.
- A deleted VLAN leaves a Wi-Fi in its other networks.

### Multi-WAN

- A line that dropped and came back at once could stay unused, while the page said that it was online. Without a second line that worked, there was no internet. Now the line is used again.

### Device Control

- A pause that you set just as another one ended could be refused, or lost. Now it is always saved.
- When the firewall refuses a pause, the page says so. Before, it looked saved.

### Pages that stopped

- **Router Access** opens when the certificate for HTTPS is damaged. Before, the whole page stopped, also the part for the password.
- A link to a device that was cut off no longer stops **Device Control** or **Data usage**.

### Other pages

- **Throughput** on Home shows the real speed with hardware offload on, for the internet over a VLAN or PPPoE, and for Wi-Fi.
- **Weekly Report**: a report that you clear stays cleared.
- **USB sharing** no longer asks the router without a pause when a format of a disk ends in an odd way.

### Safer

- A name with a second line in it could run a command, for someone who was logged in. All checks of names now look at the whole text.
- **LuCI Access** can no longer change the settings of the web server, and the log of Cloudflare Tunnel is private.
- The GeoIP files are checked before they go into the firmware.

## New tests

- Every page is opened with a router that gives no answer, a wrong one, or a very odd one.
- 150 pauses in a row, while the router changes the same list.
- Thousands of random VLAN edits and moves of the internet port, with a check after each step.
- About 4000 calls with bad input, to every part of the router side.

## Thank you

- **ralexander87**, for the theme, the device list, and the packages.
- **Format88**, for the device names.
- **donmimo**, for finding why Throughput was too low.
- **MilesTEG1**, for the security review.

## Upgrade

- **From MilkFlint2 1.0.0 up to 1.0.9:** leave **Keep settings** on.
- **From GL.iNet stock or official OpenWrt:** turn **Keep settings** off.

## On-router checks

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
