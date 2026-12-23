// Whether an upgrade starts out keeping the settings: on only from MilkFlint2
// to a MilkFlint2 image, off for stock OpenWrt, GL.iNet, unknown, or any
// older MilkFlint / MilkFlint4 build, with the reason.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { erasedText, imageKind, keepChoice } from '../src/features/upgrade/keep.ts';

const MT6000_MF2 = 'milkflint2-1.0.0-mediatek-filogic-glinet_gl-mt6000-squashfs-sysupgrade.bin';
const MILKFLINT4 = 'milkflint4-3.2.1-mediatek-filogic-glinet_gl-be14000-squashfs-sysupgrade.bin';
const OPENWRT_MT6000 = 'openwrt-25.12.0-mediatek-filogic-glinet_gl-mt6000-squashfs-sysupgrade.bin';
const SNAPSHOT_MT6000 = 'openwrt-mediatek-filogic-glinet_gl-mt6000-squashfs-sysupgrade.bin';
const GLINET_MT6000 = 'openwrt-mt6000-4.7.0-0925-1727266862.bin';

test('the image is told by its name', () => {
  assert.equal(imageKind(MT6000_MF2), 'milkflint2');
  assert.equal(imageKind('MilkFlint2-1.0.0-sysupgrade.bin'), 'milkflint2');
  assert.equal(imageKind(MILKFLINT4), 'unknown');
  assert.equal(imageKind('MilkFlint-2.0.0-sysupgrade.bin'), 'unknown');
  assert.equal(imageKind(OPENWRT_MT6000), 'openwrt');
  assert.equal(imageKind(SNAPSHOT_MT6000), 'openwrt');
  assert.equal(imageKind(GLINET_MT6000), 'glinet');
  assert.equal(imageKind('gl-mt6000-4.7.0.bin'), 'glinet');
  assert.equal(imageKind('firmware.bin'), 'unknown');
  assert.equal(imageKind('immortalwrt-24.10.0-mediatek-filogic-glinet_gl-mt6000-squashfs-sysupgrade.bin'), 'unknown');
});

test('MilkFlint2 to a MilkFlint2 image keeps the settings', () => {
  const c = keepChoice({ running: 'MilkFlint2', image: MT6000_MF2, allowBackup: true });
  assert.equal(c.keep, true);
  assert.equal(c.allowed, true);
  assert.match(c.reason, /keeps your settings/);
});

test('a check that says nothing of backups still keeps them for MilkFlint2', () => {
  assert.equal(keepChoice({ running: 'MilkFlint2', image: MT6000_MF2, allowBackup: undefined }).keep, true);
});

test('stock OpenWrt and GL.iNet images start with factory settings, and say why', () => {
  const openwrt = keepChoice({ running: 'MilkFlint2', image: OPENWRT_MT6000, allowBackup: true });
  assert.equal(openwrt.keep, false);
  assert.equal(openwrt.allowed, true);
  assert.match(openwrt.reason, /OpenWrt/);
  const gl = keepChoice({ running: 'MilkFlint2', image: GLINET_MT6000, allowBackup: true });
  assert.equal(gl.keep, false);
  assert.equal(gl.allowed, true);
  assert.match(gl.reason, /GL\.iNet/);
});

test('a name that says nothing keeps nothing unless the user turns it on', () => {
  const c = keepChoice({ running: 'MilkFlint2', image: 'firmware.bin', allowBackup: true });
  assert.equal(c.keep, false);
  assert.equal(c.allowed, true);
  assert.equal(c.kind, 'unknown');
  assert.match(c.reason, /doesn’t say/);
});

test('an image that can’t keep settings can’t, whatever its name', () => {
  const c = keepChoice({ running: 'MilkFlint2', image: MT6000_MF2, allowBackup: false });
  assert.equal(c.keep, false);
  assert.equal(c.allowed, false);
});

test('a router not on MilkFlint2 (including older MilkFlint, MilkFlint4, OpenWrt, or unknown) starts afresh', () => {
  const oldMf = keepChoice({ running: 'MilkFlint', image: MT6000_MF2, allowBackup: true });
  assert.equal(oldMf.keep, false);
  assert.equal(oldMf.allowed, true);
  assert.match(oldMf.reason, /runs MilkFlint/);

  const mf4 = keepChoice({ running: 'MilkFlint4', image: MT6000_MF2, allowBackup: true });
  assert.equal(mf4.keep, false);
  assert.equal(mf4.allowed, true);
  assert.match(mf4.reason, /runs MilkFlint4/);

  const ow = keepChoice({ running: 'OpenWrt', image: MT6000_MF2, allowBackup: true });
  assert.equal(ow.keep, false);
  assert.equal(ow.allowed, true);
  assert.match(ow.reason, /runs OpenWrt/);

  const unknown = keepChoice({ running: undefined, image: MT6000_MF2, allowBackup: true });
  assert.equal(unknown.keep, false);
  assert.equal(unknown.allowed, true);
  assert.match(unknown.reason, /Couldn’t read/);
});

test('erasing says Wi-Fi is off and a cable is needed, except on GL.iNet’s firmware', () => {
  assert.match(erasedText('milkflint2'), /Wi-Fi off: only a device on a cable/);
  assert.match(erasedText('unknown'), /192\.168\.1\.1/);
  assert.doesNotMatch(erasedText('glinet'), /192\.168\.1\.1/);
});
