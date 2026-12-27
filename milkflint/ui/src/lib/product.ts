// MilkFlint is a whole firmware. MilkUI is the same interface as a package on someone's own OpenWrt
// (milkflint/milkui): there the firmware, LuCI and what is installed are theirs.

/** This is MilkUI. */
export const ADDON: boolean = (import.meta.env as Partial<Record<string, unknown>> | undefined)?.['VITE_ADDON'] === '1';

/** Where the firmware of a router with MilkUI comes from. */
export const OPENWRT_IMAGES = 'https://firmware-selector.openwrt.org/';

/** What this router does not have (milkflint/router.json, by way of vite.config.ts): pages that need it are not in the build. */
export const LACKS: ReadonlySet<string> = new Set(
  ((import.meta.env as Partial<Record<string, string>> | undefined)?.['VITE_LACKS'] ?? '').split(' '),
);
