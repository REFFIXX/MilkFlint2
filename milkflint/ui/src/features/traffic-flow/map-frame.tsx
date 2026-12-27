// What is around the globe and the flat map: the colours, a hint, and a card for the dot under the mouse.
import type { ReactElement, ReactNode } from 'react';
import type { TrafficArc } from './arcs';

export interface MapHover {
  x: number;
  y: number;
  /** the size of the picture, so that the card stays in it */
  w: number;
  h: number;
  arc: TrafficArc;
}

export function MapFrame({
  hint,
  filtered,
  onClearFilters,
  hover,
  children,
}: {
  hint: string;
  filtered: boolean;
  onClearFilters: () => void;
  hover: MapHover | undefined;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="relative h-full min-h-85 w-full overflow-hidden rounded-xl border bg-background select-none">
      {children}

      {/* Legend HUD */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-chart-2" /> HTTPS/TCP
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-chart-3" /> QUIC/Gaming
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-chart-4" /> DNS/VPN
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-destructive" /> Blocked probe
        </span>
      </div>

      {/* Interactive hint */}
      <div className="pointer-events-none absolute right-14 bottom-3 left-3 px-1 text-xs text-muted-foreground/80">{hint}</div>

      {filtered && (
        <button
          type="button"
          className="absolute top-3 right-3 cursor-pointer rounded-full border border-primary/40 bg-popover/90 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
          onClick={onClearFilters}
        >
          Show all ×
        </button>
      )}

      {/* Floating hover card */}
      {hover !== undefined && (
        <div
          className="pointer-events-none absolute z-10 max-w-60 rounded-lg border bg-popover/95 px-3 py-2 text-xs shadow-xl backdrop-blur-sm"
          style={{
            left: Math.max(12, Math.min(hover.x + 14, Math.max(12, hover.w - 252))),
            top: Math.max(12, Math.min(hover.y - 12, Math.max(12, hover.h - 84))),
          }}
        >
          <p className="font-semibold text-foreground">{hover.arc.country}</p>
          <p className="truncate text-xs text-primary">{hover.arc.label}</p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{hover.arc.detail}</p>
        </div>
      )}
    </div>
  );
}
