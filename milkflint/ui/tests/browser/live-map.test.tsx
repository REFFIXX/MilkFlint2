import 'virtual:milkflint-themes.css';
import '@/styles.css';
import { type ReactElement, useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import type { TrafficFlow } from '@/features/traffic-flow/api';
import { MapCanvas } from '@/features/traffic-flow/map-canvas';
import { PopOut } from '@/components/pop-out';

const flow = (cc: string): TrafficFlow =>
  ({
    id: cc,
    device: 'PC',
    deviceId: 'aa:bb',
    band: 'eth',
    srcIp: '192.168.1.5',
    dstIp: '203.0.113.7',
    cc,
    country: '',
    org: 'Example',
    asn: '64500',
    proto: 'tcp',
    port: 443,
    service: 'HTTPS',
    category: 'web',
    inbound: false,
    bytesDown: 1000,
    bytesUp: 1000,
    downBps: 1000,
    upBps: 1000,
  }) as unknown as TrafficFlow;
const FLOWS = [flow('AU')];
const NONE: [] = [];
const nothing = (): void => undefined;

afterEach(async () => {
  await cleanup();
});

/** The end of the only line: the dot is the one place where the mouse finds a country. */
async function findDot(canvas: HTMLCanvasElement): Promise<{ x: number; y: number }> {
  const { width, height } = canvas.getBoundingClientRect();
  for (let y = height * 0.4; y < height; y += 12)
    for (let x = width * 0.7; x < width; x += 12) {
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: canvas.getBoundingClientRect().left + x,
          clientY: canvas.getBoundingClientRect().top + y,
        }),
      );
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (document.body.textContent.includes('Example · AS64500')) return { x, y };
    }
  throw new Error('no dot on the map');
}

test('the flat map names the country under the mouse, and a click picks it', async () => {
  await page.viewport(1000, 800);
  const pick = vi.fn();
  const screen = await render(
    <div style={{ width: 600, height: 432 }}>
      <MapCanvas
        homeCc="DK"
        flows={FLOWS}
        probes={NONE}
        selectedCc={undefined}
        filtered={false}
        paused={false}
        onSelectCc={pick}
        onClearFilters={nothing}
      />
    </div>,
  );
  const canvas = screen.container.querySelector('canvas');
  if (canvas === null) throw new Error('no canvas');
  const dot = await findDot(canvas);
  await userEvent.click(canvas, { position: dot });
  expect(pick).toHaveBeenCalledWith('AU');
});

test('the wheel of a mouse and two fingers both zoom the map, and a small zoom out gives the whole world back', async () => {
  await page.viewport(1000, 800);
  const pick = vi.fn();
  const screen = await render(
    <div style={{ width: 600, height: 432 }}>
      <MapCanvas
        homeCc="DK"
        flows={FLOWS}
        probes={NONE}
        selectedCc={undefined}
        filtered={false}
        paused={false}
        onSelectCc={pick}
        onClearFilters={nothing}
      />
    </div>,
  );
  const canvas = screen.container.querySelector('canvas');
  if (canvas === null) throw new Error('no canvas');
  const dot = await findDot(canvas);
  const settle = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 700));
  const clicked = async (): Promise<boolean> => {
    pick.mockClear();
    await userEvent.click(canvas, { position: dot });
    return pick.mock.calls.length > 0;
  };
  const wheel = (deltaY: number): boolean => {
    const rect = canvas.getBoundingClientRect();
    return canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY, clientX: rect.left + 60, clientY: rect.top + 200, bubbles: true, cancelable: true }),
    );
  };
  expect(wheel(-400)).toBe(false); // the page stays where it is
  await settle();
  expect(await clicked()).toBe(false);
  wheel(4000);
  await settle();
  expect(await clicked()).toBe(true);

  const finger = (type: string, pointerId: number, x: number): void => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new PointerEvent(type, { pointerId, pointerType: 'touch', clientX: rect.left + x, clientY: rect.top + 200, bubbles: true }),
    );
  };
  const capture = vi.spyOn(canvas, 'setPointerCapture').mockImplementation(nothing);
  finger('pointerdown', 11, 100);
  finger('pointerdown', 12, 160);
  finger('pointermove', 12, 300);
  finger('pointerup', 12, 300);
  finger('pointerup', 11, 100);
  await settle();
  expect(await clicked()).toBe(false);
  // the whole world lets a finger scroll the page, a part of it does not
  expect(canvas.style.touchAction).toBe('none');
  wheel(4000);
  await settle();
  expect(canvas.style.touchAction).toBe('');
  expect(await clicked()).toBe(true);

  // after one of two fingers is lifted, the other one still moves the map: the land is painted again
  wheel(-400);
  await settle();
  const painted = vi.spyOn(CanvasRenderingContext2D.prototype, 'clip');
  finger('pointerdown', 21, 200);
  finger('pointerdown', 22, 260);
  finger('pointerup', 22, 260);
  finger('pointerout', 22, 260);
  await settle();
  expect(painted).not.toHaveBeenCalled();
  finger('pointermove', 21, 120);
  await settle();
  expect(painted).toHaveBeenCalled();
  finger('pointerup', 21, 120);
  finger('pointerout', 21, 120);
  painted.mockRestore();
  capture.mockRestore();
});

function Picture(): ReactElement {
  const [count, setCount] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setCount(count + 1);
      }}
    >
      pressed {count}
    </button>
  );
}

test('a view grows to fill the window, keeps what it was doing, and goes back to its place', async () => {
  await page.viewport(1000, 800);
  const outside = vi.fn();
  // a parent that would hold a fixed element, and cut it off
  const screen = await render(
    <div style={{ transform: 'translateX(0)', overflow: 'hidden', width: 420, padding: 20 }}>
      <button type="button" onClick={outside}>
        behind
      </button>
      <PopOut label="map" className="h-108">
        <Picture />
      </PopOut>
    </div>,
  );
  await screen.getByRole('button', { name: 'pressed 0' }).click();
  const box = screen.getByRole('button', { name: 'pressed 1' }).element().parentElement;
  if (box === null) throw new Error('no box');
  const before = box.getBoundingClientRect();

  await screen.getByRole('button', { name: 'Show the map on the full page' }).click();
  await expect.element(screen.getByRole('dialog', { name: 'Live map, full page' })).toBeVisible();
  // it starts from its own place
  expect(box.getBoundingClientRect().width).toBeLessThan(970);
  await expect.poll(() => Math.round(box.getBoundingClientRect().width)).toBe(976);
  expect(Math.round(box.getBoundingClientRect().height)).toBe(776);
  await expect.element(screen.getByRole('button', { name: 'pressed 1' })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Close the full page map' })).toHaveFocus();

  await userEvent.keyboard('{Escape}');
  await expect.poll(() => document.querySelector('[role=dialog]')).toBeNull();
  const after = box.getBoundingClientRect();
  expect([after.left, after.top, after.width, after.height]).toEqual([before.left, before.top, before.width, before.height]);
  await expect.element(screen.getByRole('button', { name: 'pressed 1' })).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Show the map on the full page' })).toHaveFocus();

  // a click next to it closes it, and does not reach the page behind it
  await screen.getByRole('button', { name: 'Show the map on the full page' }).click();
  await expect.poll(() => Math.round(box.getBoundingClientRect().width)).toBe(976);
  document.elementFromPoint(4, 4)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  await expect.poll(() => document.querySelector('[role=dialog]')).toBeNull();
  expect(outside).not.toHaveBeenCalled();
});
