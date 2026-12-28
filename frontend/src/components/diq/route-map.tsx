import { useEffect, useRef } from "react";
import type * as Leaflet from "leaflet";

import { formatKm, haversineKm, type LatLng } from "@/lib/deliveryiq";

type Props = {
  center: LatLng;
  a: LatLng | null;
  b: LatLng | null;
  /** Which point the next tap on the map places. */
  active: "a" | "b";
  showDistance: boolean;
  onPlace: (which: "a" | "b", point: LatLng) => void;
};

const pinHtml = (letter: "A" | "B", label: string) =>
  `<div class="diq-pin diq-pin-${letter.toLowerCase()}"><div class="diq-pin-dot">${letter}</div><span class="diq-pin-label">${label}</span></div>`;

/** OpenStreetMap map where A (restaurant) and B (customer) are placed by tapping and dragging. */
export function RouteMap({ center, a, b, active, showDistance, onPlace }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const live = useRef({ active, onPlace });
  live.current = { active, onPlace };
  const api = useRef<{
    L: typeof Leaflet;
    map: Leaflet.Map;
    layer: Leaflet.LayerGroup;
  } | null>(null);
  const data = useRef({ center, a, b, showDistance });
  data.current = { center, a, b, showDistance };

  const draw = () => {
    const ctx = api.current;
    if (!ctx) return;
    const { L, map, layer } = ctx;
    const { a: pa, b: pb, showDistance: show } = data.current;
    layer.clearLayers();
    const add = (which: "a" | "b", p: LatLng) => {
      const marker = L.marker([p.lat, p.lng], {
        draggable: true,
        keyboard: false,
        icon: L.divIcon({
          className: "",
          html: pinHtml(which === "a" ? "A" : "B", which === "a" ? "Restaurant" : "Client"),
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        }),
        zIndexOffset: which === "a" ? 100 : 200,
      });
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        live.current.onPlace(which, { lat: pos.lat, lng: pos.lng });
      });
      marker.addTo(layer);
    };
    if (pa && pb) {
      L.polyline(
        [
          [pa.lat, pa.lng],
          [pb.lat, pb.lng],
        ],
        { color: "#3C3C3C", weight: 3, dashArray: "7 9", lineCap: "round", interactive: false },
      ).addTo(layer);
      if (show) {
        L.marker([(pa.lat + pb.lat) / 2, (pa.lng + pb.lng) / 2], {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: "",
            html: `<div class="diq-dist">${formatKm(haversineKm(pa, pb))}</div>`,
            iconSize: [0, 0],
          }),
          zIndexOffset: 50,
        }).addTo(layer);
      }
    }
    if (pa) add("a", pa);
    if (pb) add("b", pb);
    if (pa && pb) {
      const bounds = L.latLngBounds([pa.lat, pa.lng], [pb.lat, pb.lng]);
      if (!map.getBounds().pad(-0.12).contains(bounds)) {
        map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    void import("leaflet").then((mod) => {
      const el = holder.current;
      if (cancelled || !el) return;
      const L = mod.default ?? mod;
      const c = data.current.center;
      const map = L.map(el, { zoomControl: true, attributionControl: true }).setView(
        [c.lat, c.lng],
        12,
      );
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);
      map.on("click", (e) => {
        live.current.onPlace(live.current.active, { lat: e.latlng.lat, lng: e.latlng.lng });
      });
      api.current = { L, map, layer: L.layerGroup().addTo(map) };
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(el);
      el.dataset["ready"] = "true";
      draw();
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      api.current?.map.remove();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(draw, [a, b, showDistance]); // eslint-disable-line react-hooks/exhaustive-deps

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    api.current?.map.setView([center.lat, center.lng], 12);
  }, [center.lat, center.lng]);

  return (
    <div
      ref={holder}
      data-testid="route-map"
      role="application"
      aria-label="Carte : touche pour placer le restaurant (A) et le client (B)"
      className="h-full w-full"
    />
  );
}
