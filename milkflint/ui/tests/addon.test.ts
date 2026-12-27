// MilkUI is this interface on someone's own OpenWrt (milkflint/milkui). MilkFlint must not become it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepChoice } from '../src/features/upgrade/keep.ts';
import { ADDON } from '../src/lib/product.ts';

const OPENWRT = 'openwrt-25.12.8-mediatek-filogic-glinet_gl-mt3000-squashfs-sysupgrade.bin';

test('without the switch of milkui/build.py this is MilkFlint', () => {
  assert.equal(ADDON, false);
});

test('OpenWrt to OpenWrt keeps the settings with MilkUI, and not with MilkFlint', () => {
  const image = { running: 'OpenWrt', image: OPENWRT, allowBackup: true };
  assert.equal(keepChoice({ ...image, addon: true }).keep, true);
  assert.equal(keepChoice(image).keep, false);
});

test('MilkUI does not keep settings by itself for another image', () => {
  assert.equal(keepChoice({ running: 'OpenWrt', image: 'firmware.bin', allowBackup: true, addon: true }).keep, false);
  assert.equal(keepChoice({ running: 'OpenWrt', image: OPENWRT, allowBackup: false, addon: true }).allowed, false);
});
