'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, Minus, LocateFixed } from 'lucide-react';
import { DEFAULT_CENTER, project, unproject, routeView, type MapPoint } from '@/lib/geo';

// Web Mercator tile viewport. Only visible tiles are requested; browser caching is preserved.
export function RouteMap({
  a,
  b,
  onPlace,
  initialCenter = DEFAULT_CENTER,
  interactive = false,
  fitPoints = true,
}: {
  a: MapPoint | null;
  b: MapPoint | null;
  onPlace?: (point: MapPoint) => void;
  initialCenter?: MapPoint;
  interactive?: boolean;
  fitPoints?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const initial = a && b && fitPoints ? routeView({ a, b }) : { center: initialCenter, zoom: 15 };
  const [view, setView] = useState(initial);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; center: MapPoint; moved: boolean } | null>(null);
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      const loaded = Array.from(
        container.current?.querySelectorAll<HTMLImageElement>('.map-tiles img') || [],
      ).some((img) => img.naturalWidth > 0);
      if (!loaded) setFailed(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [view.zoom, view.center.lat, view.center.lng, size.width, size.height]);
  const center = project(view.center, view.zoom);
  const left = center.x - size.width / 2,
    top = center.y - size.height / 2;
  const count = 2 ** view.zoom;
  const tiles = [];
  for (let x = Math.floor(left / 256); x <= Math.floor((left + size.width) / 256); x++) {
    for (let y = Math.floor(top / 256); y <= Math.floor((top + size.height) / 256); y++) {
      if (y < 0 || y >= count || !size.width) continue;
      const tileX = ((x % count) + count) % count;
      const template =
        process.env.NEXT_PUBLIC_MAP_TILE_TEMPLATE ||
        'https://tile.openstreetmap.de/{z}/{x}/{y}.png';
      const url = template
        .replace('{z}', String(view.zoom))
        .replace('{x}', String(tileX))
        .replace('{y}', String(y));
      tiles.push(
        <img
          key={`${view.zoom}/${x}/${y}`}
          src={url}
          width="256"
          height="256"
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          onLoad={() => setFailed(false)}
          style={{ left: x * 256 - left, top: y * 256 - top }}
        />,
      );
    }
  }
  const screen = (p: MapPoint) => {
    const pixel = project(p, view.zoom),
      world = 256 * count;
    const dx = ((((pixel.x - center.x + world / 2) % world) + world) % world) - world / 2;
    return { x: dx + size.width / 2, y: pixel.y - top };
  };
  const pa = a ? screen(a) : null,
    pb = b ? screen(b) : null;
  const fit = () => setView(a && b ? routeView({ a, b }) : { center: initialCenter, zoom: 15 });
  const zoom = (delta: number) => {
    setFailed(false);
    setView((v) => ({ ...v, zoom: Math.max(3, Math.min(18, v.zoom + delta)) }));
  };
  return (
    <div
      className={`route-map ${interactive ? 'is-interactive' : ''}`}
      ref={container}
      tabIndex={interactive ? 0 : undefined}
      role="region"
      aria-label={interactive ? 'Carte de sélection du trajet' : 'Carte du trajet sélectionné'}
      onKeyDown={(e) => {
        if (!interactive) return;
        const offsets: Record<string, [number, number]> = {
          ArrowLeft: [-70, 0],
          ArrowRight: [70, 0],
          ArrowUp: [0, -70],
          ArrowDown: [0, 70],
        };
        if (offsets[e.key]) {
          e.preventDefault();
          const [dx, dy] = offsets[e.key];
          setView((v) => ({ ...v, center: unproject(center.x + dx, center.y + dy, v.zoom) }));
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          onPlace?.(view.center);
        }
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          zoom(1);
        }
        if (e.key === '-') {
          e.preventDefault();
          zoom(-1);
        }
      }}
      onPointerDown={(e) => {
        if (!interactive || e.button !== 0 || (e.target as HTMLElement).closest('button,a')) return;
        drag.current = { x: e.clientX, y: e.clientY, center: view.center, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.x,
          dy = e.clientY - drag.current.y;
        if (Math.hypot(dx, dy) > 5) drag.current.moved = true;
        if (drag.current.moved) {
          const start = project(drag.current.center, view.zoom);
          setView((v) => ({ ...v, center: unproject(start.x - dx, start.y - dy, v.zoom) }));
        }
      }}
      onPointerUp={(e) => {
        const start = drag.current;
        drag.current = null;
        if (!start || !interactive) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
        if (!start.moved) {
          const rect = e.currentTarget.getBoundingClientRect();
          onPlace?.(unproject(left + e.clientX - rect.left, top + e.clientY - rect.top, view.zoom));
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <div className="map-tiles" aria-hidden="true">
        {tiles}
      </div>
      <svg className="map-overlay" width="100%" height="100%" aria-hidden="true">
        {pa && pb && (
          <>
            <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#fff" strokeWidth="7" />
            <line
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke="#176c74"
              strokeWidth="4"
              strokeDasharray="9 6"
            />
          </>
        )}
      </svg>
      {pa && (
        <span
          className="map-pin pin-a"
          style={{ left: pa.x, top: pa.y }}
          aria-label="A : Restaurant"
        >
          A
        </span>
      )}
      {pb && (
        <span
          className="map-pin pin-b"
          style={{ left: pb.x, top: pb.y }}
          aria-label="B : Destination"
        >
          B
        </span>
      )}
      {interactive && (
        <>
          <span className="map-crosshair" aria-hidden="true" />
          <div className="map-controls">
            <button
              type="button"
              onClick={() => zoom(1)}
              aria-label="Zoom avant"
              disabled={view.zoom === 18}
            >
              <Plus size={18} />
            </button>
            <button
              type="button"
              onClick={() => zoom(-1)}
              aria-label="Zoom arrière"
              disabled={view.zoom === 3}
            >
              <Minus size={18} />
            </button>
            <button type="button" onClick={fit} aria-label="Recentrer la carte">
              <LocateFixed size={18} />
            </button>
          </div>
        </>
      )}
      {failed && (
        <span className="map-failure" role="status">
          Fond de carte indisponible. Vérifiez votre connexion Internet.
        </span>
      )}
      <a
        className="map-attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors · FOSSGIS
      </a>
    </div>
  );
}
