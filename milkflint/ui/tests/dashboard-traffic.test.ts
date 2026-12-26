// Home's traffic while hardware offload moves it past some of the counters.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { larger, sumKnown } from '@/features/dashboard/model';
import { portUnder } from '@/features/dashboard/ports';

test('the port under the internet: of a VLAN, and of nothing else', () => {
  const devices = {
    'lan2.300': { type: '8021q', parent: 'lan2' },
    internet: { type: '8021q', parent: 'eth1' },
    'br-wan': { type: 'bridge' },
  };
  assert.equal(portUnder('lan2.300', devices), 'lan2');
  assert.equal(portUnder('internet', devices), 'eth1');
  assert.equal(portUnder('eth1.911', devices), 'eth1');
  // internet over Wi-Fi: the name of a radio has a dot too
  for (const same of ['eth1', 'br-wan', 'pppoe-wan', 'phy0.1-sta0', 'wwan0']) assert.equal(portUnder(same, devices), same);
  assert.equal(portUnder(undefined, devices), undefined);
});

test('the counter that saw more of the traffic is right', () => {
  assert.equal(larger(32, 782), 782);
  assert.equal(larger(782, 32), 782);
  assert.equal(larger(undefined, 5), 5);
  assert.equal(larger(0, undefined), 0);
  assert.equal(larger(undefined, undefined), undefined);
});

test('a device without counters does not hide the others', () => {
  assert.equal(sumKnown([5, undefined, 7]), 12);
  assert.equal(sumKnown([undefined]), undefined);
  assert.equal(sumKnown([]), undefined);
});
