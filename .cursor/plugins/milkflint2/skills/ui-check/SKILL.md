---
name: ui-check
description: Run and interpret MilkFlint2 milkflint UI quality gates (typecheck, lint, unit + browser tests, build).
---

# UI check

From the repo root, then the UI:

```bash
python3 scripts/check-milkflint.py
python3 scripts/release-prep.py --self-test
python3 scripts/release-prep.py --check
python3 scripts/require-green-check.py --self-test
python3 scripts/upstream-watch.py --self-test
cd milkflint/ui
pnpm install
pnpm exec playwright install chromium
pnpm check
```

`scripts/check-milkflint.py` checks UI ubus calls against rpcd methods and ACLs, fs imports, mkdir parents, sqm sync after a queue write, `CONFIG_VERSION_NUMBER` release notes, boot-policy init states, multi-radio hostapd lookup, security hygiene, `keep.d/milkflint` persistence, single `/cgi-bin/luci` exit, flash-wear intervals, and Flint 2-only diffconfig/workflow guards.

`pnpm check` = typecheck + lint + format:check + node tests + vitest browser + vite build.

GitHub runs both (plus `ucode -c` compile checks and committed `htdocs` diff verification) on pull requests and pushes to `main` (`.github/workflows/check.yml`). A world build is the tag / `workflow_dispatch` workflow only. Do not add a WSL firmware build.

- Prefer Vitest browser / Playwright for dashboard regressions over BrowserStack (router UI is LAN-bound).
- For API/docs questions about Vitest browser mode or React 19, use Context7 (`/vitest-dev/vitest`, `/vitest-community/vitest-browser-react`).
- Keep Monokai milk theme tokens and existing feature folder layout under `src/features`.
- Require help tips (`explain` with optional `recommended` cues / hints) on hardware UX pages.
- Preserve config-safe MilkFlint2 upgrade paths (and Keep settings OFF from stock, OpenWrt, or older MilkFlint). Plan features for GL-MT6000 only.
- Polish bar: smooth motion/UX (“AMAZING”), not bare functional chrome.
