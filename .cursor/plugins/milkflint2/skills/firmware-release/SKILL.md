---
name: firmware-release
description: Prepare or verify a MilkFlint2 firmware version tag and GitHub Actions release build for GL-MT6000.
---

# Firmware release

1. Confirm `CONFIG_VERSION_NUMBER` in `milkflint/diffconfig` matches the intended tag (e.g. `1.0.0` → tag `v1.0.0`).
2. Ensure `docs/RELEASE-<version>.md` exists, includes the three required on-router checks, and matches `README.md` (`python3 scripts/release-prep.py --check`).
3. Confirm real **GL-MT6000** hardware verification is complete before tagging `v1.0.0` or claiming hardware validation.
4. Run `python3 scripts/upstream-watch.py` before a firmware build. A newer version upstream is only a notice. A new advisory stops the build: read it, and record it in `milkflint/upstream-accepted.txt`. `take` is the feed version the image will compile. `hold` leaves mt76, hostapd, uci, and netifd as they are in this tree. The script does not rewrite those packages.
5. A `v*` tag starts `build-openwrt.yml` on the owner's runner: the image, the VM test, and then the GitHub release, once Check MilkFlint is green on that commit. Release only when the owner says so.
6. Release assets appear only after the **Publish release** step succeeds. Until then `gh release view vX.Y.Z` may 404.
7. Image name pattern: `milkflint2-*-glinet_gl-mt6000-squashfs-sysupgrade.bin`.
8. Save notable release/CI facts to Supermemory (project scope) when the user cares about follow-up.
