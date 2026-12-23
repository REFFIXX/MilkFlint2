# milkflint2 (Cursor plugin)

Local agent tooling for **MilkFlint2** — OpenWrt on GL-MT6000 (Flint 2).

## Install / sync to your machine

From the repo root:

```bash
mkdir -p ~/.cursor/plugins/local
rsync -a --delete .cursor/plugins/milkflint2/ ~/.cursor/plugins/local/milkflint2/
```

Or run `./scripts/sync-milkflint2-plugin.sh`.

Cursor picks up plugins under `~/.cursor/plugins/local/` automatically (reload window if needed).

## Components

| Kind | What it gives you |
|------|-------------------|
| **Rules** | Always-on conventions + UX prefs (Monokai milk, help tips, `eth0` protection, config-safe MilkFlint2 upgrades) |
| **Skills** | `firmware-release`, `ui-check`, `openwrt-research` |
| **Commands** | `/milkflint-status` — CI + release snapshot |

Supermemory / Context.dev / Context7 come from your Cursor MCP / marketplace plugins — not duplicated here.

## Usage

- Firmware tag/release work → skill `firmware-release`
- Dashboard / React UI changes → skill `ui-check`
- mt76 / `mt7915e` / OpenWrt / GL.iNet questions → skill `openwrt-research`
