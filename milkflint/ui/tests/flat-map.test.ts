import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TrafficFlow, TrafficProbe } from '../src/features/traffic-flow/api.ts';
import { buildArcs, homeOf } from '../src/features/traffic-flow/arcs.ts';
import {
  CLOSEST,
  FLAT_LAND,
  flatCurve,
  keepInside,
  MAP_HEIGHT,
  mapScale,
  mapX,
  mapY,
  onCurve,
  WHOLE_WORLD,
  zoomAt,
} from '../src/features/traffic-flow/flat-map.ts';

const near = (a: number, b: number): void => {
  assert.ok(Math.abs(a - b) < 1e-6, `${String(a)} is not ${String(b)}`);
};

test('places are where they belong on the flat map', () => {
  near(mapX(-180), 0);
  near(mapX(0), 0.5);
  assert.ok(mapY(56) < mapY(0) && mapY(0) < mapY(-34), 'north is up');
  assert.ok(mapY(83.6) >= 0 && mapY(-56) <= MAP_HEIGHT, 'Greenland and South America fit');
  assert.ok(FLAT_LAND.length > 50);
  for (const ring of FLAT_LAND) {
    assert.ok(ring.every(Number.isFinite));
    // no line back across the whole world, where land crosses the date line
    for (let i = 2; i < ring.length; i += 2) assert.ok(Math.abs((ring[i] ?? 0) - (ring[i - 2] ?? 0)) < 0.5);
  }
});

test('a line starts at home, ends at its country, and rises between them', () => {
  const [lat, lon] = homeOf('DK');
  const c = flatCurve([lat, lon], 37, -95);
  near(onCurve(c, 0).x, mapX(lon));
  near(onCurve(c, 1).x, mapX(-95));
  near(onCurve(c, 1).y, mapY(37));
  assert.ok(onCurve(c, 0.5).y < (mapY(lat) + mapY(37)) / 2);
  // home itself is a destination too
  assert.ok(Object.values(flatCurve([lat, lon], lat, lon)).every(Number.isFinite));
});

test('the map cannot be lost: not past its edge, and not further out than the whole world', () => {
  for (const [w, h] of [
    [555, 430],
    [340, 340],
    [1900, 900],
    [200, 200],
  ] as const) {
    assert.deepEqual(keepInside({ x: 9, y: -9, zoom: 0.1 }, w, h), WHOLE_WORLD);
    const close = keepInside({ x: 9, y: 9, zoom: 99 }, w, h);
    assert.equal(close.zoom, CLOSEST);
    const scale = mapScale(w, h, close.zoom);
    near((1 - close.x) * scale, w / 2);
    near((MAP_HEIGHT - close.y) * scale, h / 2);
  }
});

test('a zoom keeps the place under the mouse', () => {
  const [w, h] = [1200, 600];
  const start = keepInside({ x: 0.5, y: MAP_HEIGHT / 2, zoom: 3 }, w, h);
  const [px, py] = [700, 260];
  const place = (view: typeof start): number => view.x + (px - w / 2) / mapScale(w, h, view.zoom);
  near(place(zoomAt(start, 5, px, py, w, h)), place(start));
  assert.deepEqual(zoomAt(start, 1, px, py, w, h), WHOLE_WORLD);
});

test('one line for each country, kind, and port, and the probes too', () => {
  const flow = (cc: string, port: number): TrafficFlow =>
    ({
      cc,
      port,
      category: 'web',
      country: '',
      org: '',
      asn: '',
      proto: 'tcp',
      service: '',
      device: 'PC',
      bytesDown: 1,
      bytesUp: 1,
    }) as TrafficFlow;
  const probe = { cc: 'CN', port: 23, country: '', proto: 'tcp', service: '', ip: '203.0.113.9' } as TrafficProbe;
  const arcs = buildArcs([flow('US', 443), flow('US', 443), flow('DE', 443), flow('', 1), flow('ZZ', 1)], [probe]);
  assert.deepEqual(
    arcs.map((arc) => [arc.cc, arc.kind]),
    [
      ['US', 'web'],
      ['DE', 'web'],
      ['CN', 'probe'],
    ],
  );
});
