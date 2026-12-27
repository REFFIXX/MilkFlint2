import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routerName } from '@/lib/router-name';
import type { Board } from '@/lib/api/system';

const board = (hostname: string): Board => ({ hostname, model: 'Flint', release: { distribution: 'MilkFlint2' } });

test('the tab and the menu show the name of the router', () => {
  assert.equal(routerName(board('Attic')), 'Attic');
  // the name it comes with says nothing new
  assert.equal(routerName(board('milkflint2')), 'Flint');
  assert.equal(routerName(undefined), 'Router');
});
