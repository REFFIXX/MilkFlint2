# MilkFlint2 1.0.1

Stability, security, and polish update for the **GL.iNet GL-MT6000 (Flint 2)** on pinned OpenWrt `main` (`dad8b7a1014e362f79dc80c8f76438d6b224a28b`) / kernel **6.18** / **`mt7915e`** Wi-Fi 6 (`phy0` 2.4 GHz + `phy1` 5 GHz).

This release ports every applicable shared fix from **MilkFlint4 v3.2.2**, adds a dedicated **IoT Wi-Fi** page, fixes a critical single-threaded `rpcd` deadlock in **Live traffic**, and hardens backend security and edge cases across `rpcd` plugins, init scripts, and the Monokai milk React UI.

- **OpenWrt `main` base SHA:** `dad8b7a1014e362f79dc80c8f76438d6b224a28b`
- **Target:** `mediatek/filogic` · `glinet_gl-mt6000` (`cat /tmp/sysinfo/board_name` → `glinet,gl-mt6000`)
- **Port contract:** `eth1` (2.5G WAN, `gmac1` → `phy1`), `lan1` (2.5G LAN, MT7531 `port@5` → `phy7`), `lan2`–`lan5` (1G LAN, MT7531 `port@0`–`port@3`). `eth0` (`gmac0` ↔ MT7531 `port@6`) remains internal and protected from user link bounce.
- **Upgrade policy:** **Keep settings: ON** when upgrading from **MilkFlint2 1.0.0**. Leave **Keep settings: OFF** (`sysupgrade -n`) when coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds.
- **Hardware verification status:** **Pending.** Build, static, `ucode -c`, unit, browser, and 54-route crawl checks pass; real on-router GL-MT6000 validation has not been performed yet.

## Highlights

### Live traffic deadlock fix & guardrail
- Replaced an in-process `bus.call('iwinfo', 'info', ...)` inside single-threaded `rpcd` with direct in-kernel `nl80211` `NL80211_CMD_GET_INTERFACE` queries so **Live traffic** can no longer deadlock the admin panel.
- Added line-by-line `/proc/net/nf_conntrack` streaming, shared GeoIP cache trimming, 300 s negative caching, IPv4-mapped/ULA `is_private_ip()` handling, backward clock-jump protection, `timeout 2` guards, and a `10 s` probe cache TTL.
- Added `check_rpcd_no_self_call()` to `scripts/check-milkflint.py` to prevent future `rpcd` self-call deadlocks.

### Dedicated IoT Wi-Fi page (`#/wifi-iot`)
- Added **IoT Wi-Fi** reusing the existing `wifi-guest` UCI slots with persisted `kind`, `scope="iot" | "guest"`, 3-slot limit guidance, and **Guest & IoT** summary cards on Home and **VLANs & ports** — scoped cleanly to GL-MT6000 dual-band **2.4 / 5 GHz**.

### Shared UI & UX polish (from MilkFlint4 v3.2.2 + 54-route crawl)
- **Live traffic canvases:** Added `wakeRef` + `ResizeObserver`, idle `rAF` stopping when paused or under reduced motion, antipodal `slerp` fallback on the globe, `TimelineStrip` scaling, and `onPointerCancel` handling (retaining the **Flint 2** / 4-core pipeline).
- **Dialogs, sheets & timeouts:** Protected `apply-status` toasts from closing open dialogs/sheets (`onPointerDownOutside`); added `30 s` `ubus` abort timeouts and upload XHR timeouts (`60 s` backup restore, `120 s` upgrade).
- **Burrow VPN:** Failed Proton SRP script tags are now cleaned up and retryable; transient polling errors keep last-good sessions/settings; empty numeric inputs are guarded; added a **Cancel** button while connecting.
- **Networking & system pages:** Moving a WAN VLAN now migrates custom MTU and syncs Smart Queue cleanly (and restores cloned MAC/MTU when cleared); IPv6 keeps custom `ra_mininterval`/`ra_maxinterval`; Mesh validates empty Gate SSID and >63-character keys; Logs stops polling when paused or on the Firewall tab; Notifications enforces strict ntfy topic syntax; Startup blocks overlapping service actions.
- **Home & Health checks:** Hardware-offload conflict links directly to `#/sqm`, fixed duplicate badge dot, suppressed `sqm`/`mwan3` notices in AP mode, and switched `mwan3` detection to `milkflint.mwan3 service` to eliminate the fresh-flash false positive.
- **Custom VLAN DNS intercepts & SafeSearch:** Custom-named VLAN zones are now discovered and preserved across DNS saves; added `ecosia` SafeSearch option to match the backend.
- **Light theme polish:** Updated light `theme-color` (`#f8f4f8`) and synced `meta[name="color-scheme"]` / `theme-color` dynamically from `--background`; reused the shared pink-`2` Monokai milk logo; trimmed duplicated `Why?` copy on package updates.
- **Verification tooling:** Expanded `verify-all-pages.mjs` to **54 routes** (adding `tailscale`, `usb-share`, and `wifi-iot`) and fixed the pink-`2` logo assertion; fixed `banip report` and SQM bandwidth mock fixtures.

### Backend security & edge-case hardening
- **Device Control:** Persisted `usage.last`, fixed midnight rollover saving, exported `day_stamp()`, triggered `cut()` only after `fill()`/`save_state()` succeed with rollback on failure, fixed negative modulo wraparound in `local()`, included `masq='1'` zones in `internet_zones()`, and checked `writefile()` byte counts.
- **SSH:** Both `PasswordAuth` and `RootPasswordAuth` are checked on backend and UI before allowing password login off with 0 keys; validated SSH key type/base64 blob and cleaned up temp files on write/chmod/rename failure.
- **USB 3.0 Sharing (NFS & SMB):** NFS exports skip non-guest shares, restrict access to the active LAN CIDR (skipping exports if unavailable), drop `insecure`, and validate real directories/mountpoints without symlinks. Added `sambashare` type checks, safe stop/unmount/restart cycles, strict `bool` validation on `enabled`, and failed-mountpoint cleanup.
- **Notifications:** Refuses to reuse a saved Bearer token in `test` unless the target origin matches the saved server URL.
- **Content Filtering:** Guarded `NaN` limits and skipped writing 24/7 blocked-service schedules when an overnight window (`end <= start`) is encountered.
- **Backup & Reset:** Created snapshots with `umask 077`, enforced a strict `[-d]` `tar -tvzf` type allowlist, checked filenames via `tar -tzf` (preserving spaces), and staged restores in a `0700` directory.
- **Packages, Upgrade, Tailscale & VPN:** Expanded `PROTECTED` by 20 runtime-critical packages; required strict `bool` `keep` with synchronous `sysupgrade --test` when `force !== true`; required strict `bool` `enabled` for Tailscale; moved WireGuard public-key temp files into `0o700` `mkdtemp()` directories and matched `fwmark` in `rule_present()`.
- **AdGuard Home & banIP:** Fixed non-POSIX regex, scoped YAML `querylog` migration with `awk` (atomic rename), fixed `reload_service()` to call `start` when disabled, returned `feed_unavailable` when no `@milkflint` repo is configured, guarded concurrent update checks, and used a `0o700` temp dir for feed fetches. Tightened `banip` `OWN_FEEDS` writes to `0o600` and validated `ban_fetchparm` flags via an allowlist.
- **Persistence & secrets:** Added `/usr/share/GeoIP/` to `keep.d/milkflint` (so MaxMind DBs and banIP country zones survive sysupgrades), enforced atomic `0o600` `maxmind.key` writes with a stale-TTL `geoip-update.lock`, and enforced `0o700`/`0o600` permissions on `clients`, `dashboard`, and `themes` state files.
- **Init & CI:** Added 30 s expiry check loop to `luci-access/init` (pre-NTP safety), `kill -9` escalation to `radar-scan-watchdog`, AP-mode IPv6 RA skip + paired RA intervals in `uci-defaults.sh`, and fixed `prev_ym` month rollover plus the `usr/bin/flint4-geoip` rootfs check in `build-firmware.yml`.

## Keep settings

- **Upgrading from MilkFlint2 1.0.0:** Leave **Keep settings ON**.
- **Coming from GL.iNet stock, official OpenWrt, or older MilkFlint builds:** Leave **Keep settings OFF** (or pass `-n` to `sysupgrade`).

## On the router

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- **Live traffic** (`#/traffic-flow`) opens and refreshes smoothly without stalling the admin UI.
- **IoT Wi-Fi** (`#/wifi-iot`) creates a dedicated 2.4 / 5 GHz network and shows its **IoT / Smart home** badge under **VLANs & ports**.
- Upgrading from `1.0.0` with **Keep settings ON** preserves `/etc/milkflint/`, `/srv/adguardhome/`, and `/usr/share/GeoIP/`.
- `eth1` (2.5G WAN), `lan1` (2.5G LAN), and `lan2`–`lan5` (1G LAN) link cleanly; `eth0` remains protected.
