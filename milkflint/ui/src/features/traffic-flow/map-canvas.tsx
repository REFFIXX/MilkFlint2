import { type PointerEvent, type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOnScreen } from '@/hooks/use-on-screen';
import { arcColor, buildArcs, homeOf, type TrafficArc, type TrafficMapProps } from './arcs';
import {
  CLOSEST,
  FLAT_LAND,
  type FlatCurve,
  flatCurve,
  keepInside,
  mapScale,
  mapX,
  mapY,
  type MapView,
  onCurve,
  WHOLE_WORLD,
  zoomAt,
} from './flat-map';
import { FRAME_MS, paintLayer } from './layer';
import { type MapHover, MapFrame } from './map-frame';
import { readTrafficPalette, withAlpha } from './palette';

interface MapArc extends TrafficArc {
  curve: FlatCurve;
}

interface Dot {
  x: number;
  y: number;
  arc: MapArc;
}

const TOUCH = window.matchMedia('(pointer: coarse)').matches;
/** How much of its line a light covers. */
const TAIL = 0.16;

function nearest(dots: readonly Dot[], x: number, y: number, within: number): Dot | undefined {
  let best: Dot | undefined;
  let closest = within;
  for (const dot of dots) {
    const far = Math.hypot(dot.x - x, dot.y - y);
    if (far < closest) {
      closest = far;
      best = dot;
    }
  }
  return best;
}

/** The world as a flat map, with the same moving traffic as the globe. */
export function MapCanvas({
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
  const viewRef = useRef<MapView>(WHOLE_WORLD);
  /** The zoom that the picture glides to, and the place that stays where it is. */
  const glideRef = useRef<{ zoom: number; x: number; y: number }>(undefined);
  const dragRef = useRef<{ x: number; y: number; moved: boolean }>(undefined);
  const pointerRef = useRef<{ x: number; y: number }>(undefined);
  const hoverKeyRef = useRef<string>(undefined);
  /** The fingers on the map. */
  const touchRef = useRef(new Map<number, { x: number; y: number }>());
  const dotsRef = useRef<readonly Dot[]>([]);
  const pausedRef = useRef(paused);
  const visibleRef = useRef(true);
  const wakeRef = useRef<() => void>(undefined);

  const [homeLat, homeLon] = homeOf(homeCc);
  const arcs = useMemo(
    () => buildArcs(flows, probes).map((arc): MapArc => ({ ...arc, curve: flatCurve([homeLat, homeLon], arc.lat, arc.lon) })),
    [flows, probes, homeLat, homeLon],
  );
  const arcsRef = useRef(arcs);
  useEffect(() => {
    arcsRef.current = arcs;
    pausedRef.current = paused;
    wakeRef.current?.();
  }, [arcs, paused]);

  useOnScreen(
    canvasRef,
    useCallback((visible: boolean) => {
      visibleRef.current = visible;
      if (visible) wakeRef.current?.();
    }, []),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas === null || ctx === null || ctx === undefined) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const land = document.createElement('canvas');
    let painted = '';
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let paletteFrame = 0;
    let pal = readTrafficPalette();

    const render = (now: number): void => {
      if (dragRef.current === undefined && now - last < FRAME_MS && now > last) {
        raf = window.requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const moving = !pausedRef.current && !reduceMotion;
      if (moving) t += dt;
      if (paletteFrame++ % 30 === 0) pal = readTrafficPalette();

      const dpr = Math.min(2, window.devicePixelRatio > 0 ? window.devicePixelRatio : 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const glide = glideRef.current;
      if (glide !== undefined) {
        const zoom = viewRef.current.zoom;
        const near = reduceMotion || Math.abs(glide.zoom - zoom) < 0.004;
        const next = near ? glide.zoom : zoom + (glide.zoom - zoom) * (1 - Math.pow(0.00002, dt));
        viewRef.current = zoomAt(viewRef.current, next, glide.x, glide.y, w, h);
        if (near) glideRef.current = undefined;
      }
      const view = keepInside(viewRef.current, w, h);
      viewRef.current = view;
      // the whole world has nowhere to go, so a finger scrolls the page. Closer, it moves the map.
      canvas.style.touchAction = view.zoom > 1 ? 'none' : '';
      const scale = mapScale(w, h, view.zoom);
      const left = w / 2 - view.x * scale;
      const top = h / 2 - view.y * scale;
      const homeX = left + mapX(homeLon) * scale;
      const homeY = top + mapY(homeLat) * scale;

      // The land is painted again only after a move, a zoom, or another theme.
      const look = [w, h, dpr, left.toFixed(1), top.toFixed(1), scale.toFixed(1), pal.bg, pal.quic, pal.muted, pal.fg].join();
      if (look !== painted) {
        painted = look;
        paintLayer(land, w, h, dpr, (ctx) => {
          // A soft light around home
          const light = ctx.createRadialGradient(homeX, homeY, 0, homeX, homeY, Math.max(w, h) * 0.55);
          light.addColorStop(0, withAlpha(pal.quic, 13));
          light.addColorStop(1, withAlpha(pal.quic, 0));
          ctx.fillStyle = light;
          ctx.fillRect(0, 0, w, h);

          // The grid goes on past the map, to the edge of the picture
          ctx.strokeStyle = withAlpha(pal.fg, 5);
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          const cell = scale / 12;
          for (let x = left - Math.ceil(left / cell) * cell; x < w; x += cell) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          const equator = top + mapY(0) * scale;
          for (let y = equator - Math.ceil(equator / cell) * cell; y < h; y += cell) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
          ctx.stroke();

          ctx.beginPath();
          ctx.rect(left, 0, scale, h);
          ctx.clip();
          ctx.beginPath();
          for (const ring of FLAT_LAND) {
            for (let i = 0; i < ring.length; i += 2) {
              const x = left + (ring[i] ?? 0) * scale;
              const y = top + (ring[i + 1] ?? 0) * scale;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
          }
          ctx.fillStyle = withAlpha(pal.muted, 17);
          ctx.fill();
          ctx.strokeStyle = withAlpha(pal.fg, 26);
          ctx.lineWidth = 0.7;
          ctx.stroke();
        });
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(land, 0, 0, w, h);

      const dots: Dot[] = [];
      ctx.lineCap = 'round';
      for (const arc of arcsRef.current) {
        const colors = arcColor(arc.kind, pal);
        const c = arc.curve;
        const probe = arc.kind === 'probe';
        const x = left + c.x1 * scale;
        const y = top + c.y1 * scale;
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = Math.min(1.7, 0.8 + arc.weight * 0.12);
        ctx.beginPath();
        ctx.moveTo(left + c.x0 * scale, top + c.y0 * scale);
        ctx.quadraticCurveTo(left + c.mx * scale, top + c.my * scale, x, y);
        ctx.stroke();

        // A light runs along it: a wide soft line under a thin bright one. A probe comes to the router.
        if (!reduceMotion) {
          const at = (t * arc.speed + arc.phase) % 1;
          const from = probe ? 1 - at : Math.max(0, at - TAIL);
          const to = probe ? Math.min(1, 1 - at + TAIL) : at;
          ctx.beginPath();
          for (let i = 0; i <= 10; i++) {
            const p = onCurve(c, from + ((to - from) * i) / 10);
            if (i === 0) ctx.moveTo(left + p.x * scale, top + p.y * scale);
            else ctx.lineTo(left + p.x * scale, top + p.y * scale);
          }
          ctx.strokeStyle = colors.glow;
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.strokeStyle = colors.dot;
          ctx.lineWidth = 1.9;
          ctx.stroke();
        }

        dots.push({ x, y, arc });
        const pulse = reduceMotion ? 0 : (t * (probe ? 1.8 : 0.9) + arc.phase * 3) % 1;
        ctx.strokeStyle = colors.glow;
        ctx.globalAlpha = (1 - pulse) * 0.7;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 3.5 + pulse * (probe ? 11 : 7), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.dot;
        ctx.beginPath();
        ctx.arc(x, y, probe ? 2.8 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      dotsRef.current = dots;

      // The router
      const pulse = reduceMotion ? 0 : (t * 0.5) % 1;
      ctx.strokeStyle = withAlpha(pal.success, 75);
      ctx.globalAlpha = 1 - pulse;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(homeX, homeY, 5 + pulse * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.success;
      ctx.beginPath();
      ctx.arc(homeX, homeY, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.fg;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const pointer = pointerRef.current;
      const under =
        pointer === undefined || dragRef.current?.moved === true ? undefined : nearest(dots, pointer.x, pointer.y, 16);
      if (under?.arc.id !== hoverKeyRef.current) {
        hoverKeyRef.current = under?.arc.id;
        setHover(under === undefined ? undefined : { x: under.x, y: under.y, w, h, arc: under.arc });
      }

      raf = visibleRef.current && (moving || glideRef.current !== undefined) ? window.requestAnimationFrame(render) : 0;
    };

    const wake = (): void => {
      if (raf !== 0 || !visibleRef.current) return;
      last = performance.now() - FRAME_MS;
      raf = window.requestAnimationFrame(render);
    };
    wakeRef.current = wake;
    const ro = new ResizeObserver(wake);
    ro.observe(canvas);

    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const from = glideRef.current?.zoom ?? viewRef.current.zoom;
      glideRef.current = {
        zoom: Math.max(1, Math.min(CLOSEST, from * Math.exp(-e.deltaY * 0.0018))),
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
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
  }, [homeLat, homeLon]);

  /** The finger that stays goes on moving the map from where it is. */
  const letGo = (e: PointerEvent<HTMLCanvasElement>): void => {
    touchRef.current.delete(e.pointerId);
    const [rest] = touchRef.current.values();
    dragRef.current = rest === undefined ? undefined : { ...rest, moved: true };
  };
  // a finger that is lifted leaves too, right after it went up
  const leave = (e: PointerEvent<HTMLCanvasElement>): void => {
    letGo(e);
    pointerRef.current = undefined;
    wakeRef.current?.();
  };
  const place = (e: PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  return (
    <MapFrame
      hint={`${TOUCH ? 'Pinch' : 'Scroll'} to zoom · Drag to move · ${TOUCH ? 'Tap' : 'Click'} a dot for that country`}
      filtered={filtered}
      onClearFilters={onClearFilters}
      hover={hover}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
        aria-label="Flat world map showing live traffic flows"
        onPointerDown={(e) => {
          touchRef.current.set(e.pointerId, place(e));
          // the second finger zooms: what it does is no click
          dragRef.current = { ...place(e), moved: touchRef.current.size > 1 };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const now = place(e);
          pointerRef.current = now;
          const touch = touchRef.current;
          const [a, b] = [...touch.values()];
          if (touch.has(e.pointerId)) touch.set(e.pointerId, now);
          if (a !== undefined && b !== undefined) {
            const [c = a, d = b] = [...touch.values()];
            const { width, height } = e.currentTarget.getBoundingClientRect();
            const view = viewRef.current;
            const scale = mapScale(width, height, view.zoom);
            const wider = Math.hypot(c.x - d.x, c.y - d.y) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
            const x = (c.x + d.x) / 2;
            const y = (c.y + d.y) / 2;
            const held = { ...view, x: view.x - (x - (a.x + b.x) / 2) / scale, y: view.y - (y - (a.y + b.y) / 2) / scale };
            viewRef.current = zoomAt(held, view.zoom * wider, x, y, width, height);
            glideRef.current = undefined;
            wakeRef.current?.();
            return;
          }
          const drag = dragRef.current;
          if (drag !== undefined) {
            const dx = now.x - drag.x;
            const dy = now.y - drag.y;
            if (drag.moved || Math.hypot(dx, dy) > 3) {
              const { width, height } = e.currentTarget.getBoundingClientRect();
              const view = viewRef.current;
              const scale = mapScale(width, height, view.zoom);
              viewRef.current = keepInside({ ...view, x: view.x - dx / scale, y: view.y - dy / scale }, width, height);
              glideRef.current = undefined;
              dragRef.current = { ...now, moved: true };
            }
          }
          wakeRef.current?.();
        }}
        onPointerUp={(e) => {
          const click = dragRef.current?.moved === false;
          letGo(e);
          if (!click) return;
          const { x, y } = place(e);
          const hit = nearest(dotsRef.current, x, y, 18);
          if (hit !== undefined) onSelectCc(selectedCc === hit.arc.cc ? undefined : hit.arc.cc);
          else if (filtered) onClearFilters();
        }}
        onPointerLeave={leave}
        onPointerCancel={leave}
      />
    </MapFrame>
  );
}
