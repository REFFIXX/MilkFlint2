// The flat map of the world: where a place is on it, and what part of it shows. No drawing here.
import { LAND_POLYGONS } from './world-data';

const DEG = Math.PI / 180;

/** Miller's projection: like the maps that people know, but the north is not blown up as much. */
const miller = (lat: number): number => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * DEG));

const NORTH = 83.7;
const SOUTH = -57;
/** The map is 1 wide and this high. */
export const MAP_HEIGHT = (miller(NORTH) - miller(SOUTH)) / (2 * Math.PI);

/** x is 0 to 1 from west to east, y is 0 at the top. */
export const mapX = (lon: number): number => (lon + 180) / 360;
export const mapY = (lat: number): number => (miller(NORTH) - miller(Math.max(-85, Math.min(85, lat)))) / (2 * Math.PI);

/**
 * x, y of each point of a coastline. Land that crosses the date line (the east of Russia, Fiji) is on both
 * sides of a flat map, so it is there twice, and each one goes on past the edge, where the drawing is cut off.
 */
function flatRings(ring: readonly number[]): Float32Array[] {
  const out = new Float32Array(ring.length);
  let turn = 0;
  let west = 0;
  let east = 1;
  for (let i = 0; i < ring.length; i += 2) {
    const lon = ring[i] ?? 0;
    const step = lon - (ring[i - 2] ?? lon);
    if (step > 180) turn--;
    else if (step < -180) turn++;
    const x = mapX(lon) + turn;
    west = Math.min(west, x);
    east = Math.max(east, x);
    out[i] = x;
    out[i + 1] = mapY(ring[i + 1] ?? 0);
  }
  const moved = (by: number): Float32Array => out.map((value, i) => (i % 2 === 0 ? value + by : value));
  return [out, ...(west < 0 ? [moved(1)] : []), ...(east > 1 ? [moved(-1)] : [])];
}

/** The coastlines. Antarctica has no traffic, and would take a third of the map. */
export const FLAT_LAND: readonly Float32Array[] = LAND_POLYGONS.filter((ring) =>
  ring.some((value, i) => i % 2 === 1 && value > SOUTH),
).flatMap(flatRings);

export interface FlatCurve {
  x0: number;
  y0: number;
  /** the point that pulls the line up */
  mx: number;
  my: number;
  x1: number;
  y1: number;
}

/** A line from home that rises like the ones on the globe. A longer one rises more. */
export function flatCurve(home: readonly [number, number], lat: number, lon: number): FlatCurve {
  const x0 = mapX(home[1]);
  const y0 = mapY(home[0]);
  const x1 = mapX(lon);
  const y1 = mapY(lat);
  const far = Math.hypot(x1 - x0, y1 - y0);
  // to the south a line has no room to rise, so it bends to the side
  const side = Math.abs(x1 - x0) < far * 0.35 ? (x1 < x0 ? -0.22 : 0.22) * far : 0;
  return { x0, y0, mx: (x0 + x1) / 2 + side, my: (y0 + y1) / 2 - far * 0.42, x1, y1 };
}

export function onCurve(c: FlatCurve, t: number): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * c.x0 + 2 * u * t * c.mx + t * t * c.x1,
    y: u * u * c.y0 + 2 * u * t * c.my + t * t * c.y1,
  };
}

/** What shows: the place in the middle, and how close. 1 is the whole world. */
export interface MapView {
  x: number;
  y: number;
  zoom: number;
}

export const WHOLE_WORLD: MapView = { x: 0.5, y: MAP_HEIGHT / 2, zoom: 1 };
export const CLOSEST = 8;

/** How many pixels the width of the world is, in a picture of w by h. */
export const mapScale = (w: number, h: number, zoom: number): number =>
  Math.max(1, Math.min(w - 24, (h - 72) / MAP_HEIGHT)) * zoom;

/** Never further out than the whole world, and never past its edge. */
export function keepInside(view: MapView, w: number, h: number): MapView {
  const zoom = Math.max(1, Math.min(CLOSEST, view.zoom));
  const scale = mapScale(w, h, zoom);
  const hold = (at: number, size: number, room: number): number =>
    size * scale <= room ? size / 2 : Math.max(room / 2 / scale, Math.min(size - room / 2 / scale, at));
  return { x: hold(view.x, 1, w), y: hold(view.y, MAP_HEIGHT, h), zoom };
}

/** Closer or further, while the place under the mouse (px, py) stays under it. */
export function zoomAt(view: MapView, zoom: number, px: number, py: number, w: number, h: number): MapView {
  const next = Math.max(1, Math.min(CLOSEST, zoom));
  const before = mapScale(w, h, view.zoom);
  const after = mapScale(w, h, next);
  return keepInside(
    {
      x: view.x + (px - w / 2) * (1 / before - 1 / after),
      y: view.y + (py - h / 2) * (1 / before - 1 / after),
      zoom: next,
    },
    w,
    h,
  );
}
