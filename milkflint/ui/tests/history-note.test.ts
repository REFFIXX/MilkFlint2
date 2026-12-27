import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noteChange } from '@/lib/history';

// it runs right after a save: an error in here made a page say that a good save had failed
test('the history never stops a save: no address bar, and no router', async () => {
  assert.equal(typeof window, 'undefined');
  await assert.doesNotReject(noteChange());
  await assert.doesNotReject(noteChange('wifi'));
});
