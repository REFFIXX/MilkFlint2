// A custom theme stays after a reload. index.html then puts its CSS in the page
// before the stylesheet arrives, so the order of the two must not matter.
import { afterEach, expect, test } from 'vitest';
import { themeCss } from '@/theme/css';
import { resolveCustom } from '@/theme/custom-runtime';
import { themes } from '@/theme/themes';

const mine = resolveCustom(
  {
    id: 'custom-mine',
    name: 'Mine',
    base: 'monokai-milk',
    colors: { light: { primary: '#123456' }, dark: { primary: '#abcdef' } },
  },
  themes,
);

afterEach(() => {
  document.querySelectorAll('style[data-test]').forEach((el) => {
    el.remove();
  });
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-darkmode');
});

function add(css: string): void {
  const el = document.createElement('style');
  el.dataset['test'] = '1';
  el.textContent = css;
  document.head.append(el);
}

for (const [order, sheets] of [
  ['before the stylesheet (after a reload)', [themeCss([mine], { root: false }), themeCss(themes)]],
  ['after the stylesheet (just chosen)', [themeCss(themes), themeCss([mine], { root: false })]],
] as const) {
  for (const [dark, color] of [
    ['false', '#123456'],
    ['true', '#abcdef'],
  ] as const) {
    test(`custom theme ${order}, dark ${dark}`, () => {
      sheets.forEach(add);
      document.documentElement.setAttribute('data-theme', 'custom-mine');
      document.documentElement.setAttribute('data-darkmode', dark);
      expect(getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()).toBe(color);
    });
  }
}
