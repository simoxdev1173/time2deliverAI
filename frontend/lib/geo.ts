export type MapPoint = { lat: number; lng: number };
export type DeliveryRoute = { a: MapPoint; b: MapPoint };
export const DEFAULT_CENTER: MapPoint = { lat: 33.5922, lng: -7.6184 };
export const MOROCCO_CITIES: Record<string, MapPoint> = {
  Casablanca: DEFAULT_CENTER,
  Rabat: { lat: 34.0209, lng: -6.8416 },
};
export function distanceKm(a: MapPoint, b: MapPoint) {
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat),
    dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function project(point: MapPoint, zoom: number) {
  const size = 256 * 2 ** zoom;
  const lat = (Math.max(-85.0511, Math.min(85.0511, point.lat)) * Math.PI) / 180;
  return {
    x: ((point.lng + 180) / 360) * size,
    y: ((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * size,
  };
}
export function unproject(x: number, y: number, zoom: number): MapPoint {
  const size = 256 * 2 ** zoom;
  return {
    lat:
      (Math.atan(Math.sinh(Math.PI * (1 - (2 * Math.max(0, Math.min(size, y))) / size))) * 180) /
      Math.PI,
    lng: (((((x / size) * 360) % 360) + 360) % 360) - 180,
  };
}
export function routeView(route: DeliveryRoute) {
  const a = project(route.a, 0),
    b = project(route.b, 0);
  if (b.x - a.x > 128) b.x -= 256;
  if (a.x - b.x > 128) b.x += 256;
  const span = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), 0.001);
  return {
    center: unproject((a.x + b.x) / 2, (a.y + b.y) / 2, 0),
    zoom: Math.max(3, Math.min(15, Math.floor(Math.log2(140 / span)))),
  };
}
export const formatPoint = (point: MapPoint) => `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`;
