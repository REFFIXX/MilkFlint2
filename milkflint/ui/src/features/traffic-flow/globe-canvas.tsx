import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOnScreen } from '@/hooks/use-on-screen';
import { arcColor, buildArcs, homeOf, type TrafficArc, type TrafficMapProps } from './arcs';
import { FRAME_MS, paintLayer } from './layer';
import { type MapHover, MapFrame } from './map-frame';
import { readTrafficPalette, withAlpha } from './palette';
import { LAND_POLYGONS } from './world-data';

const DEG = Math.PI / 180;

interface GlobeArc extends TrafficArc {
  /** Its curve from home, before the globe turns: x, y, z of each step. */
  path: Float32Array;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function latLonToVec3(lat: number, lon: number): Vec3 {
  const phi = lat * DEG;
  const theta = lon * DEG;
  const cosPhi = Math.cos(phi);
  return {
    x: cosPhi * Math.sin(theta),
    y: Math.sin(phi),
    z: cosPhi * Math.cos(theta),
  };
}

function rotatePoint(v: Vec3, yaw: number, pitch: number): Vec3 {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = v.x * cosY + v.z * sinY;
  const z1 = -v.x * sinY + v.z * cosY;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = v.y * cosP - z1 * sinP;
  const z2 = v.y * sinP + z1 * cosP;
  return { x: x1, y: y2, z: z2 };
}

function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  if (omega < 0.001) {
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
  }
  const sinO = Math.sin(omega);
  if (Math.abs(sinO) < 0.0001) {
    // Antipodal fallback: route via an orthogonal great-circle axis to avoid NaN.
    const ax = Math.abs(a.x) < 0.9 ? 1 : 0;
    const ay = ax === 1 ? 0 : 1;
    const perpX = a.y * 0 - a.z * ay;
    const perpY = a.z * ax - a.x * 0;
    const perpZ = a.x * ay - a.y * ax;
    const rawLen = Math.hypot(perpX, perpY, perpZ);
    const len = rawLen > 0 ? rawLen : 1;
    const ang = t * Math.PI;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    return {
      x: a.x * ca + (perpX / len) * sa,
      y: a.y * ca + (perpY / len) * sa,
      z: a.z * ca + (perpZ / len) * sa,
    };
  }
  const wa = Math.sin((1 - t) * omega) / sinO;
  const wb = Math.sin(t * omega) / sinO;
  return {
    x: a.x * wa + b.x * wb,
    y: a.y * wa + b.y * wb,
    z: a.z * wa + b.z * wb,
  };
}

/** x, y, z of each point of a line on the globe. */
function flatten(points: readonly Vec3[]): Float32Array {
  const out = new Float32Array(points.length * 3);
  points.forEach((p, i) => {
    out.set([p.x, p.y, p.z], i * 3);
  });
  return out;
}

// The coastlines and the grid as points in space, worked out once.
const LAND: readonly Float32Array[] = LAND_POLYGONS.map((flat) =>
  flatten(Array.from({ length: flat.length / 2 }, (_, i) => latLonToVec3(flat[i * 2 + 1] ?? 0, flat[i * 2] ?? 0))),
);
const steps = (from: number, to: number, by: number): number[] =>
  Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
const GRID: readonly Float32Array[] = [
  ...steps(-60, 60, 30).map((lat) => flatten(steps(-180, 180, 6).map((lon) => latLonToVec3(lat, lon)))),
  ...steps(-180, 150, 30).map((lon) => flatten(steps(-84, 84, 6).map((lat) => latLonToVec3(lat, lon)))),
];

/** Steps of an arc's curve. */
const ARC_STEPS = 96;

function arcPath(home: Vec3, lat: number, lon: number): Float32Array {
  const dest = latLonToVec3(lat, lon);
  const angle = Math.acos(Math.max(-1, Math.min(1, home.x * dest.x + home.y * dest.y + home.z * dest.z)));
  const height = 0.06 + (angle / Math.PI) * 0.24;
  return flatten(
    Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
      const t = i / ARC_STEPS;
      const v = slerp(home, dest, t);
      const length = Math.hypot(v.x, v.y, v.z);
      const k = (1 + Math.sin(t * Math.PI) * height) / (length > 0 ? length : 1);
      return { x: v.x * k, y: v.y * k, z: v.z * k };
    }),
  );
}

export function GlobeCanvas({
  homeCc,
  flows,
  probes,
  selectedCc,
  filtered,
  paused,
  onSelectCc,
  onClearFilters,
}: TrafficMapProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<MapHover>();
  const rotRef = useRef({ yaw: -0.25, pitch: 0.48, vx: 0, vy: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0, moved: false });
  const projectedDotsRef = useRef<{ x: number; y: number; arc: GlobeArc }[]>([]);
  const pointerRef = useRef<{ x: number; y: number } | undefined>(undefined);
  const hoverKeyRef = useRef<string | undefined>(undefined);

  const [homeLat, homeLon] = homeOf(homeCc);
  const homeVec = useMemo(() => latLonToVec3(homeLat, homeLon), [homeLat, homeLon]);

  const arcs = useMemo(
    () => buildArcs(flows, probes).map((arc): GlobeArc => ({ ...arc, path: arcPath(homeVec, arc.lat, arc.lon) })),
    [flows, probes, homeVec],
  );

  const arcsRef = useRef(arcs);
  useEffect(() => {
    arcsRef.current = arcs;
  }, [arcs]);

  const pausedRef = useRef(paused);
  const visibleRef = useRef(true);
  const wakeRef = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    pausedRef.current = paused;
    wakeRef.current?.();
  }, [paused]);

  useEffect(() => {
    wakeRef.current?.();
  }, [arcs]);

  useOnScreen(
    canvasRef,
    useCallback((visible: boolean) => {
      visibleRef.current = visible;
      if (visible) wakeRef.current?.();
    }, []),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastTime = performance.now();
    let tGlobal = 0;
    let paletteFrame = 0;
    const under = document.createElement('canvas');
    const over = document.createElement('canvas');
    let painted = '';
    let pal = readTrafficPalette();

    const render = (now: number): void => {
      // It turns slowly: 30 pictures a second are as smooth as 60 here, for half the work.
      if (!rotRef.current.dragging && now - lastTime < FRAME_MS && now > lastTime) {
        raf = window.requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Refresh theme tokens periodically so live theme switches apply instantly
      if (paletteFrame++ % 30 === 0) pal = readTrafficPalette();

      const dpr = Math.min(2, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const rot = rotRef.current;
      if (!rot.dragging) {
        if (!pausedRef.current && !reduceMotion) {
          rot.yaw += dt * 0.11;
          tGlobal += dt;
        }
        rot.yaw += rot.vx * dt;
        rot.pitch = Math.max(-1.15, Math.min(1.15, rot.pitch + rot.vy * dt));
        rot.vx *= Math.pow(0.08, dt);
        rot.vy *= Math.pow(0.08, dt);
      } else if (!pausedRef.current && !reduceMotion) {
        tGlobal += dt;
      }

      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.37 * rot.zoom;

      // How the globe is turned now. This runs for some 5000 points a frame, so it makes no objects.
      const cosY = Math.cos(rot.yaw);
      const sinY = Math.sin(rot.yaw);
      const cosP = Math.cos(rot.pitch);
      const sinP = Math.sin(rot.pitch);
      let px = 0;
      let py = 0;
      let pz = 0;
      const turn = (line: Float32Array, i: number): void => {
        const x = line[i * 3] ?? 0;
        const y = line[i * 3 + 1] ?? 0;
        const z = line[i * 3 + 2] ?? 0;
        const z1 = z * cosY - x * sinY;
        px = cx + (x * cosY + z * sinY) * r;
        py = cy - (y * cosP - z1 * sinP) * r;
        pz = y * sinP + z1 * cosP;
      };
      /** The part of a line in front of the globe, added to the present path. */
      const traceFront = (line: Float32Array, front: number): void => {
        let drawing = false;
        for (let i = 0; i < line.length / 3; i++) {
          turn(line, i);
          if (pz <= front) drawing = false;
          else if (drawing) ctx.lineTo(px, py);
          else {
            ctx.moveTo(px, py);
            drawing = true;
          }
        }
      };
      /** The outline of land, added to the present path. What is behind the globe follows its edge. */
      const traceLand = (line: Float32Array): void => {
        let started = false;
        let edge: number | undefined;
        for (let i = 0; i < line.length / 3; i++) {
          turn(line, i);
          if (pz <= 0) {
            const to = Math.atan2(py - cy, px - cx);
            const from = edge ?? to;
            let way = to - from;
            if (way > Math.PI) way -= 2 * Math.PI;
            else if (way < -Math.PI) way += 2 * Math.PI;
            for (let part = Math.ceil(Math.abs(way) / 0.1); part > 1; part--) {
              const a = to - (way * (part - 1)) / Math.ceil(Math.abs(way) / 0.1);
              ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
            edge = to;
            px = cx + Math.cos(to) * r;
            py = cy + Math.sin(to) * r;
          } else edge = undefined;
          if (started) ctx.lineTo(px, py);
          else {
            ctx.moveTo(px, py);
            started = true;
          }
        }
        ctx.closePath();
      };

      // The glow and the shading do not move: they are painted once, for this size and theme.
      const look = [w, h, dpr, r.toFixed(1), pal.bg, pal.quic, pal.card].join();
      if (look !== painted) {
        painted = look;
        paintLayer(under, w, h, dpr, (ctx) => {
          // A soft light behind the globe
          const halo = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.32);
          halo.addColorStop(0, withAlpha(pal.quic, 13));
          halo.addColorStop(1, withAlpha(pal.quic, 0));
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
          ctx.fill();

          // Sphere body shaded from live theme tokens
          const sphere = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.3, r * 0.05, cx, cy, r);
          sphere.addColorStop(0, pal.card);
          sphere.addColorStop(0.6, pal.bg);
          sphere.addColorStop(1, pal.bg);
          ctx.fillStyle = sphere;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        });
        paintLayer(over, w, h, dpr, (ctx) => {
          // Inner atmospheric rim
          const rim = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r);
          rim.addColorStop(0, withAlpha(pal.bg, 0));
          rim.addColorStop(1, withAlpha(pal.quic, 11));
          ctx.fillStyle = rim;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();

          // Sphere outline
          ctx.strokeStyle = withAlpha(pal.quic, 45);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
      ctx.drawImage(under, 0, 0, w, h);

      // Clip interior to sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Graticule lines
      ctx.strokeStyle = withAlpha(pal.fg, 5);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (const line of GRID) traceFront(line, 0);
      ctx.stroke();

      // Natural Earth's land: one fill and one coastline for all of it
      ctx.fillStyle = withAlpha(pal.muted, 17);
      ctx.beginPath();
      for (const ring of LAND) {
        let front = 0;
        for (let i = 0; i < ring.length / 3 && front === 0; i++) {
          turn(ring, i);
          if (pz > 0) front++;
        }
        if (front > 0) traceLand(ring);
      }
      ctx.fill();
      ctx.strokeStyle = withAlpha(pal.fg, 26);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (const ring of LAND) traceFront(ring, 0);
      ctx.stroke();

      ctx.restore();

      ctx.drawImage(over, 0, 0, w, h);

      // Draw animated 3D great-circle arcs
      const activeArcs = arcsRef.current;
      const dots: { x: number; y: number; arc: GlobeArc }[] = [];
      const hRot = rotatePoint(homeVec, rot.yaw, rot.pitch);

      for (const arc of activeArcs) {
        const colors = arcColor(arc.kind, pal);
        ctx.lineWidth = Math.min(1.7, 0.8 + arc.weight * 0.12);
        ctx.lineCap = 'round';
        ctx.strokeStyle = colors.stroke;
        ctx.beginPath();
        traceFront(arc.path, -0.15);
        ctx.stroke();

        // Traveling light comet: a wide soft line under a thin bright one
        if (!reduceMotion) {
          const rawT = (tGlobal * arc.speed + arc.phase) % 1;
          const head = Math.round((arc.kind === 'probe' ? 1 - rawT : rawT) * ARC_STEPS);
          const tail = Math.round(0.16 * ARC_STEPS);
          const from = arc.kind === 'probe' ? head : Math.max(0, head - tail);
          const to = arc.kind === 'probe' ? Math.min(ARC_STEPS, head + tail) : head;
          ctx.beginPath();
          traceFront(arc.path.subarray(from * 3, (to + 1) * 3), -0.05);
          ctx.strokeStyle = colors.glow;
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.strokeStyle = colors.dot;
          ctx.lineWidth = 1.9;
          ctx.stroke();
        }

        // Destination endpoint beacon + ripple
        turn(arc.path, ARC_STEPS);
        if (pz > 0.02) {
          const dx = px;
          const dy = py;
          dots.push({ x: dx, y: dy, arc });
          const pulse = reduceMotion ? 0 : (tGlobal * (arc.kind === 'probe' ? 1.8 : 0.9) + arc.phase * 3) % 1;
          ctx.strokeStyle = colors.glow;
          ctx.globalAlpha = (1 - pulse) * 0.7;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(dx, dy, 3.5 + pulse * (arc.kind === 'probe' ? 11 : 7), 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          ctx.fillStyle = colors.dot;
          ctx.beginPath();
          ctx.arc(dx, dy, arc.kind === 'probe' ? 2.8 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Router Home Beacon
      if (hRot.z > 0) {
        const hx = cx + hRot.x * r;
        const hy = cy - hRot.y * r;
        const pulse = reduceMotion ? 0 : (tGlobal * 0.5) % 1;
        ctx.strokeStyle = withAlpha(pal.success, 75);
        ctx.globalAlpha = 1 - pulse;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(hx, hy, 5 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.fillStyle = pal.success;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.fg;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      projectedDotsRef.current = dots;

      // Update hover target cleanly
      const ptr = pointerRef.current;
      if (ptr !== undefined) {
        let best: { x: number; y: number; arc: GlobeArc; dist: number } | undefined;
        for (const d of dots) {
          const dist = Math.hypot(d.x - ptr.x, d.y - ptr.y);
          if (dist < 16 && (best === undefined || dist < best.dist)) {
            best = { ...d, dist };
          }
        }
        const nextKey = best?.arc.id;
        if (nextKey !== hoverKeyRef.current) {
          hoverKeyRef.current = nextKey;
          setHover(best === undefined ? undefined : { x: best.x, y: best.y, w, h, arc: best.arc });
        }
      }

      const spinning =
        (!pausedRef.current && !reduceMotion) || rot.dragging || Math.abs(rot.vx) > 0.002 || Math.abs(rot.vy) > 0.002;
      if (spinning && visibleRef.current) {
        raf = window.requestAnimationFrame(render);
      } else {
        raf = 0;
      }
    };

    const wake = (): void => {
      if (raf === 0 && visibleRef.current) {
        lastTime = performance.now();
        raf = window.requestAnimationFrame(render);
      }
    };
    wakeRef.current = wake;

    const ro = new ResizeObserver(wake);
    ro.observe(canvas);

    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const r = rotRef.current;
      r.zoom = Math.max(0.75, Math.min(1.55, r.zoom - e.deltaY * 0.0008));
      wake();
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    raf = window.requestAnimationFrame(render);
    return () => {
      ro.disconnect();
      canvas.removeEventListener('wheel', onWheel);
      window.cancelAnimationFrame(raf);
      raf = 0;
      wakeRef.current = undefined;
    };
  }, [homeVec]);

  return (
    <MapFrame
      hint="Drag to turn · Scroll to zoom · Click a dot for that country"
      filtered={filtered}
      onClearFilters={onClearFilters}
      hover={hover}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Spinning 3D world globe showing live traffic flows"
        onPointerDown={(e) => {
          const r = rotRef.current;
          r.dragging = true;
          r.moved = false;
          r.lastX = e.clientX;
          r.lastY = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
          wakeRef.current?.();
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
          const r = rotRef.current;
          if (!r.dragging) {
            wakeRef.current?.();
            return;
          }
          const dx = e.clientX - r.lastX;
          const dy = e.clientY - r.lastY;
          if (Math.hypot(dx, dy) > 2) r.moved = true;
          r.yaw += dx * 0.007;
          r.pitch = Math.max(-1.15, Math.min(1.15, r.pitch + dy * 0.007));
          r.vx = dx * 0.35;
          r.vy = dy * 0.35;
          r.lastX = e.clientX;
          r.lastY = e.clientY;
          wakeRef.current?.();
        }}
        onPointerUp={(e) => {
          const r = rotRef.current;
          const wasClick = r.dragging && !r.moved;
          r.dragging = false;
          if (wasClick) {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            let hit: GlobeArc | undefined;
            let bestDist = 18;
            for (const d of projectedDotsRef.current) {
              const dist = Math.hypot(d.x - px, d.y - py);
              if (dist < bestDist) {
                bestDist = dist;
                hit = d.arc;
              }
            }
            if (hit !== undefined) {
              onSelectCc(selectedCc === hit.cc ? undefined : hit.cc);
            } else if (filtered) {
              onClearFilters();
            }
          }
        }}
        onPointerLeave={() => {
          pointerRef.current = undefined;
          hoverKeyRef.current = undefined;
          setHover(undefined);
          rotRef.current.dragging = false;
          wakeRef.current?.();
        }}
        onPointerCancel={() => {
          pointerRef.current = undefined;
          hoverKeyRef.current = undefined;
          setHover(undefined);
          rotRef.current.dragging = false;
          wakeRef.current?.();
        }}
      />
    </MapFrame>
  );
}
