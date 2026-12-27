// "New OpenWrt, with your packages": which version, which packages, and which image.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addonVersion } from '@/features/upgrade/version';
import {
  buildStep,
  essentialsMissing,
  isNewer,
  newestFor,
  pickImage,
  planPackages,
  profileOf,
  revisionNumber,
} from '@/features/upgrade/build';

test('a newer release only, never an older branch or an unfinished one', () => {
  assert.equal(newestFor('25.12.5', ['25.12.7', '24.10.8']), '25.12.7');
  assert.equal(newestFor('25.12.9', ['25.12.10', '26.6.0']), '26.6.0');
  assert.equal(newestFor('25.12.7', ['25.12.7', '24.10.8']), undefined);
  assert.equal(newestFor('SNAPSHOT', ['25.12.7']), undefined);
  assert.equal(newestFor('25.12.0-rc5', ['25.12.7']), undefined);
  assert.equal(isNewer('25.12.10', '25.12.9'), true);
});

test('the service’s name of a router', () => {
  assert.equal(profileOf('mediatek/filogic', 'glinet,gl-mt3600be'), 'glinet_gl-mt3600be');
  assert.equal(profileOf('x86/64', 'qemu-standard-pc'), 'generic');
  assert.equal(revisionNumber('r33553-be3d18fc70'), 33553);
});

const plan = (over: Partial<Parameters<typeof planPackages>[0]> = {}): ReturnType<typeof planPackages> =>
  planPackages({
    installed: ['base-files', 'wpad-mbedtls', 'htop', 'podkop', 'milkflint'],
    all: new Set(['base-files', 'wpad-mbedtls', 'htop', 'podkop', 'milkflint', 'nftables']),
    available: new Set(['base-files', 'wpad-mbedtls', 'wpad-basic-mbedtls', 'htop', 'nftables', 'fresh', 'owut']),
    defaultsNow: ['base-files', 'wpad-basic-mbedtls', 'nftables'],
    defaultsNew: ['base-files', 'wpad-basic-mbedtls', 'nftables', 'fresh'],
    changes: [{ source: 'auc', target: 'owut', revision: 26792 }],
    revision: 33553,
    ...over,
  });

test('the owner’s packages, what is new in OpenWrt, and nothing that was removed', () => {
  // wpad-basic was replaced by the owner: with both, there is no image
  assert.deepEqual(plan(), { packages: ['base-files', 'fresh', 'htop', 'nftables', 'wpad-mbedtls'], missing: ['podkop'] });
});

test('a package with a new name, and one that is gone from OpenWrt', () => {
  assert.deepEqual(plan({ installed: ['auc'] }).packages.includes('owut'), true);
  const gone = plan({ installed: ['old'], changes: [{ source: 'old', revision: 1 }] });
  assert.deepEqual(gone.missing, []);
  assert.equal(gone.packages.includes('old'), false);
  // a change that is still to come leaves the name alone
  assert.deepEqual(plan({ installed: ['auc'], revision: 100 }).missing, ['auc']);
});

test('an image without something the router needs is not asked for', () => {
  const defaults = ['base-files', 'wpad-basic-mbedtls'];
  const broken = plan({ available: new Set(['htop']) });
  assert.deepEqual(essentialsMissing(broken, defaults, new Set(['base-files'])), ['base-files']);
  assert.deepEqual(essentialsMissing(plan(), defaults, new Set(['base-files'])), []);
});

const image = (type: string, filesystem: string): { name: string; type: string; filesystem: string; sha256: string } => ({
  name: `${type}-${filesystem}`,
  type,
  filesystem,
  sha256: '0',
});

test('the image for the file system and the start of this router', () => {
  const pc = [image('rootfs', 'ext4'), image('combined-efi', 'ext4'), image('combined', 'squashfs'), image('combined', 'ext4')];
  assert.equal(pickImage(pc, { target: 'x86/64', filesystem: 'ext4', efi: false })?.name, 'combined-ext4');
  assert.equal(pickImage(pc, { target: 'x86/64', filesystem: 'ext4', efi: true })?.name, 'combined-efi-ext4');
  // never one of another file system or another start for a PC: it would not come up
  assert.equal(pickImage(pc, { target: 'x86/64', filesystem: 'squashfs', efi: true }), undefined);
  const router = [image('factory', 'squashfs'), image('sysupgrade', 'squashfs')];
  assert.equal(
    pickImage(router, { target: 'mediatek/filogic', filesystem: 'squashfs', efi: false })?.name,
    'sysupgrade-squashfs',
  );
  assert.equal(
    pickImage([image('factory', 'squashfs')], { target: 'mediatek/filogic', filesystem: 'squashfs', efi: false }),
    undefined,
  );
});

test('what it says meanwhile', () => {
  assert.equal(buildStep({ queue_position: 3 }), 'Waiting: 3 before you…');
  assert.equal(buildStep({ imagebuilder_status: 'building_image' }), 'Building the image…');
  assert.equal(addonVersion('0.1.0_beta3-r1'), '0.1.0 beta 3');
  assert.equal(addonVersion('1.0.0-r1'), '1.0.0');
});
