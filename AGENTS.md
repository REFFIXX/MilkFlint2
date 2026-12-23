# MilkFlint2 — agent notes

OpenWrt firmware for **GL-MT6000 (Flint 2)** · MT7986A · kernel **6.18** · `mt7915e` (2.4 / 5 GHz Wi-Fi 6) · React shell in `milkflint/ui`.

## Must-know

- **Base OpenWrt `main` SHA:** `dad8b7a1014e362f79dc80c8f76438d6b224a28b`
- **Version:** `milkflint/diffconfig` → `CONFIG_VERSION_NUMBER` (currently **1.0.0**). Tags: `v*`. Firmware CI: tag push or `workflow_dispatch` only (`.github/workflows/build-firmware.yml`, **Build GL-MT6000 firmware**). A dispatch with input `publish` set creates that version tag and the GitHub release after the build succeeds and **Check MilkFlint** is green on that commit.
- **Release notes:** `docs/RELEASE-*.md`. GitHub release publishes from that workflow after a successful world build.
- **Pull-request gate** (`.github/workflows/check.yml`, also on push to `main`):
  - `python3 scripts/check-milkflint.py`
  - `python3 scripts/release-prep.py --self-test`
  - `python3 scripts/release-prep.py --check`
  - `python3 scripts/require-green-check.py --self-test`
  - `python3 scripts/upstream-watch.py --self-test`
  - `ucode -c` compile check on router ucode plugins and scripts
  - `cd milkflint/ui && pnpm check` (needs Node ^24.11, pnpm, Playwright Chromium)
  - Committed UI under `package/milkflint/milkflint-ui/htdocs` must match `node scripts/package.ts`
- **No local WSL world-build path.** Image builds stay on the tag / `workflow_dispatch` workflow. Do not add a WSL or local world-build path.
- **Hardware scope:** GL-MT6000 (Flint 2) **only** — MT7986A, kernel **6.18**, `mt7915e` (`phy0` 2.4 GHz + `phy1` 5 GHz, **Wi-Fi 6 only** — no 6 GHz, no MLO, no Wi-Fi 7).
- **Explicit prohibitions:**
  - Do not add `gl-be14000` (GL-BE14000) or any other GL.iNet board, image target, DTS, or U-Boot addition.
  - Do not add BE14000-only packages or identifiers: `mt7996*` (`kmod-mt7996e`, `kmod-mt7996-firmware`, `kmod-mt7996-233-firmware`), `rtl8261*` (`rtl8261c-firmware`), `yt9224`, `sfp` (`kmod-sfp`), `pwmfan` (`kmod-hwmon-pwmfan`), or LCD packages (`glinet-panel-ui`, `milkflint4-lcd-control`, `udhcpsnoop`, `mipi-dbi-glinet-gl-be14000`, `kmod-input-touchscreen-hynitron-cst3530`).
  - Do not rebase `mt76` or add custom `mt76` patches.
  - Do not add vendor `mt_wifi` SDK blobs.
  - Do not paste another board's packet-steering, WED, CAKE ECN, GRO, or IRQ maps, and do not add PPE/QDMA shaping or other board sysctls as fixes.
  - **Never bounce `eth0`** — it is the MT7531 switch CPU conduit (`gmac0` ↔ `port@6`).
  - Do not ship a local WSL world-build script or path.
- **Port contract** (`target/linux/mediatek/dts/mt7986a-glinet-gl-mt6000.dts`):
  - `eth1`: **2.5G WAN** (`gmac1` → `phy1`, `2500base-x`)
  - `lan1`: **2.5G LAN** (MT7531 `port@5` → `phy7`, `2500base-x`)
  - `lan2`–`lan5`: **1G LAN** (MT7531 `port@0`–`port@3`)
  - `eth0`: **MT7531 CPU conduit** (`gmac0` ↔ `port@6`, `2500base-x` fixed-link) — internal only, never user-bounceable
- **Smart Queue & tuning:** Smart Queue (`sqm-scripts`, `kmod-sched`, `kmod-sched-core`, `kmod-sched-cake`, `kmod-sched-ctinfo`, `kmod-ifb`) is installed and **off** on first boot (`enabled=0`). Performance Tuning writes stock UCI and sysctl only. No WED toggle.
- **Upgrade policy:** **Keep settings: OFF** (`sysupgrade -n`) when coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds. Keep settings stays safe across future MilkFlint2 releases only; treat UCI defaults and migrations as user data.
- **Cloud agents:** prefer `PATH=/usr/local/bin:$PATH` so Node **24.11** wins over `/exec-daemon` Node 22.
- **Research:** Context.dev for OpenWrt/mt76; Context7 for Vitest/React/Vite; Supermemory for durable project memory.

## Repository architecture

- This repository is the OpenWrt build tree pinned at `dad8b7a1014e362f79dc80c8f76438d6b224a28b`. Flint 2 configuration lives in `milkflint/diffconfig`; boot-enable policy lives in `milkflint/boot-policy.txt`; board DTS lives at `target/linux/mediatek/dts/mt7986a-glinet-gl-mt6000.dts`; MilkFlint packages live under `package/milkflint`; the React UI source lives in `milkflint/ui`.
- The build uses pinned OpenWrt feeds from `feeds.conf.default` (plus pinned `burrow` `9a76828` and `logviewer` `19c6e87`). Keep kernel modules aligned with this firmware's kernel/configuration; do not install snapshot `kmod-*` packages from openwrt.org.
- The React UI is the primary everyday management interface. Full LuCI is an **Advanced** opt-in only, from **LuCI access** under Advanced (`milkflint.luci.access`, default `0`). While off, `/cgi-bin/luci/` redirects back to MilkFlint2. Turning it on enables `uhttpd` `ucode_prefix` `/cgi-bin/luci=/usr/share/ucode/luci/uhttpd.uc` (`uhttpd-mod-ucode`) for third-party LuCI apps, with an optional background auto-off maintenance timer (`milkflint.luci.until`).
- UI theme values belong in the shared theme system under `milkflint/ui/src/theme`; feature pages should follow the existing feature, API, rpcd ACL, UCI, and shared-component patterns.

## Hardware and compatibility

- Target only the GL.iNet GL-MT6000 (Flint 2), MediaTek Filogic / MT7986A, kernel 6.18. Keep WAN PHY, radios, MT7531 switch ports, USB 3.0 storage/sharing, and upgrade behavior board-specific and explicit.
- Keep `eth0` protected from link bounce and VLAN/WAN reassignment. Allowed user-bounceable ports are `eth1` and `lan1`–`lan5`.
- `mt7915e` exposes `phy0` (2.4 GHz) and `phy1` (5 GHz). Resolve radios via `resolve_radio()` / `hostapd_state()` in `features/wifi/rpcd.uc` — never hardcode `hostapd-${phy}.conf` — so helpers stay safe across single- and multi-radio phys.
- `wifi/uci-defaults` sets `GB` as the bootstrap country when unset/`00` and sets `acs_exclude_dfs=1` on 5 GHz auto channel once (respecting user overrides).
- **Never claim hardware validation without real GL-MT6000 testing.** Build/UI/static checks verify wiring and regressions, not physical RF, PHY link, or sysupgrade behavior.

## Development guardrails

- Check the current GitHub `main`, tags, release notes, and working tree before work. Retain and inspect untracked work before syncing.
- **Cross-check `MilkFlint4` for shared UI fixes:** Since `MilkFlint2` shares the React UI shell and most features with `MilkFlint4` (`REFFIXX/MilkFlint4` / sibling `/home/m00trix/milkflint4`), check recent `MilkFlint4` commits for UI, UX, and shared backend fixes that also apply here, and port them cleanly when relevant. Never import BE14000-only hardware assumptions (`lcd-setup`, 6 GHz, MLO, Wi-Fi 7, 10G/RTL8261/YT9224, SFP, PWM fan, `mt7996*`, or BE14000 tuning/WED/IRQ maps).
- Prefer selective upstream fixes tracked in `milkflint/upstream-accepted.txt`. Do not rebase `mt76` or change kernel architecture without a regression plan and explicit GL-MT6000 hardware validation.
- Keep explanatory help focused on settings where a wrong choice can cause trouble. Reuse shared UI patterns instead of adding duplicate components or parallel systems.
- Static + UI checks locally: run the 5 Python scripts above from the repo root, then `cd milkflint/ui && pnpm check`.
- Keep `milkflint/diffconfig`, `docs/RELEASE-<version>.md`, version tags, and published artifacts consistent. Do not create a release or trigger a full firmware build as part of routine UI work.
- Do not add other GL.iNet boards or port BE14000-only UI/packages (such as `lcd-setup`, 6 GHz, MLO, 10G WAN, or PWM fan controls).

## milkflint2 Cursor plugin

Canonical copy lives in-repo:

```text
.cursor/plugins/milkflint2/
```

Sync to your Cursor local plugins (desktop or cloud):

```bash
./scripts/sync-milkflint2-plugin.sh
```

Skills: `firmware-release`, `ui-check`, `openwrt-research`. Command: `/milkflint-status`.

## Learned User Preferences

- Always ship **Monokai milk** as the look everywhere (React shell and LuCI Footstrap); do not drift to other default themes.
- UX quality bar: polish, motion, and smooth interactions — “we make it smooth, we make it AMAZE AMAZE.”
- Use `explain()` with optional `recommended` cues rendered inside **Why?** so defaults stay scannable without cluttering rows.
- Hardware UX pages must include **help tips** so controls are self-explanatory.
- Plan features for **GL-MT6000** only. Do not import another board's packet steering, WED, CAKE, GRO, or IRQ maps.
- Never claim hardware validation without real GL-MT6000 testing.
- Keep future MilkFlint2 upgrades **config-safe**; coming from GL.iNet stock, official OpenWrt, or older MilkFlint defaults **Keep settings** OFF.

## Learned Workspace Facts

- MilkFlint2 stays on OpenWrt `main` (pinned base `dad8b7a1014e362f79dc80c8f76438d6b224a28b`) / kernel 6.18 / GL-MT6000 (`mt7915e`).
- Theme source of truth: `milkflint/ui/src/theme/themes/monokai-milk.ts` and `DEFAULT_THEME_ID` in `themes/index.ts`.
- Front-panel LCD features do not exist on GL-MT6000 (`lcd-setup` is intentionally absent).

## Domain ownership & change checklist

Shared UCI configs are mutated by multiple features. Before changing one, check every feature in that domain so edits stay coordinated:

| Domain | Features | Shared contract / invariant |
| --- | --- | --- |
| **WAN & switching** | `internet`, `mode`, `lan`, `ipv6`, `static-routes`, `mwan3`, `network-devices`, `vlans`, `sqm` | Any page writing `sqm` must call `syncSmartQueue` / `afterSqm`. Port roles follow `eth1` (2.5G WAN), `lan1` (2.5G LAN), `lan2`–`lan5` (1G LAN). Never bounce or reassign `eth0` (MT7531 CPU conduit). |
| **Wi-Fi radio stack** | `wifi`, `wifi-driver`, `wifi-guest`, `wifi-roaming`, `mesh`, `wifi-health`, `wifi-scan`, `radar-scan` | `mt7915e` (`phy0` 2.4 GHz + `phy1` 5 GHz, Wi-Fi 6 only — no 6 GHz / MLO). Always resolve via `resolve_radio()` / `hostapd_state()` in `features/wifi/rpcd.uc` — never hardcode `hostapd-${phy}.conf`. |
| **DNS & filtering** | `dns`, `adguardhome`, `content-filtering`, `banip`, `firewall-log`, `device-control` | AdGuard Home ships in-image (`PACKAGE_FEED_READY = false`); do not add stale `milkflint-packages.pages.dev` repos or `adguardhome@milkflint` tags. |
| **VPN & remote** | `burrow-vpn`, `vpn-client`, `remote-access`, `tailscale`, `dynamic-dns`, `ssh` | Burrow settings go through Burrow's ubus API. Secrets under `/etc/milkflint/` use `0o700` dir / `0o600` file mode. |
| **Platform & security** | `packages`, `apk-pins`, `upgrade`, `backup-reset`, `logs`, `schedules`, `usb-share`, `luci-access` | History files persisted across reboots must be listed in `keep.d/milkflint`. Only `luci-access` may contain `/cgi-bin/luci` links. No `lcd-setup` on GL-MT6000. |

## Notes

- `features/ssh` contains panels used by Router Access and is not a standalone feature page.
- `scripts/check-milkflint.py` enforces multi-radio hostapd lookup, no stale `@milkflint` feed while `PACKAGE_FEED_READY = false`, `rpcd.uc` security hygiene (`writefile` / `0o600` secrets), `keep.d/milkflint` persistence entries, single `/cgi-bin/luci` exit, `SAVE_EVERY >= 300s`, boot-policy init states, and Flint 2-only diffconfig/workflow checks.
- `scripts/release-prep.py` checks version, `docs/RELEASE-<version>.md` (including the 3 required on-router checks), and `README.md` alignment.
