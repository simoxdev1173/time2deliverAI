'use client';
import { useState } from 'react';
import { Dialog } from 'radix-ui';
import { ArrowRight, ArrowLeftRight, X } from 'lucide-react';
import { RouteMap } from '@/components/route-map';
import {
  MOROCCO_CITIES,
  distanceKm,
  formatPoint,
  type DeliveryRoute,
  type MapPoint,
} from '@/lib/geo';
import { number } from '@/lib/labels';

export function RoutePicker({
  route,
  onChange,
  disabled = false,
}: {
  route: DeliveryRoute | null;
  onChange: (route: DeliveryRoute) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState<MapPoint | null>(route?.a || null);
  const [b, setB] = useState<MapPoint | null>(route?.b || null);
  const [active, setActive] = useState<'a' | 'b'>('a');
  const [city, setCity] = useState('Casablanca');
  const [mapVersion, setMapVersion] = useState(0);
  const [fitPoints, setFitPoints] = useState(true);
  const [coordinateError, setCoordinateError] = useState('');
  const cities = MOROCCO_CITIES;
  const distance = a && b ? distanceKm(a, b) : null;
  const valid = distance !== null && distance >= 0.05 && distance <= 50;
  function place(point: MapPoint) {
    if (active === 'a') {
      setA(point);
      setActive('b');
    } else setB(point);
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) {
          setA(route?.a || null);
          setB(route?.b || null);
          setActive(route ? 'b' : 'a');
          setCoordinateError('');
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className="map-picker-button" disabled={disabled}>
          {route ? 'Modifier le trajet sur la carte' : 'Choisir le départ et l’arrivée'}
          <ArrowRight size={16} />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="map-dialog-overlay" />
        <Dialog.Content className="map-dialog">
          <div className="map-dialog-heading">
            <div>
              <span className="eyebrow">VOTRE TRAJET</span>
              <Dialog.Title>Du restaurant à la destination.</Dialog.Title>
              <Dialog.Description>
                Cliquez pour poser A, puis B. Faites glisser la carte pour vous déplacer.
              </Dialog.Description>
            </div>
            <Dialog.Close className="map-close" aria-label="Fermer la carte">
              <X size={21} />
            </Dialog.Close>
          </div>
          <div className="map-location-bar">
            <div className="map-endpoints">
              <button
                type="button"
                className={active === 'a' ? 'active' : ''}
                onClick={() => setActive('a')}
              >
                <span className="endpoint-letter">A</span>
                <span>
                  <strong>Restaurant</strong>
                  <small>{a ? formatPoint(a) : 'Placer le départ'}</small>
                </span>
              </button>
              <button
                type="button"
                className="map-swap"
                aria-label="Inverser le départ et l’arrivée"
                onClick={() => {
                  setA(b);
                  setB(a);
                }}
              >
                <ArrowLeftRight size={17} />
              </button>
              <button
                type="button"
                className={active === 'b' ? 'active' : ''}
                onClick={() => setActive('b')}
              >
                <span className="endpoint-letter endpoint-b">B</span>
                <span>
                  <strong>Destination</strong>
                  <small>{b ? formatPoint(b) : 'Placer l’arrivée'}</small>
                </span>
              </button>
            </div>
            <label className="map-city">
              Aller à
              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setFitPoints(false);
                  setMapVersion((v) => v + 1);
                }}
              >
                {Object.keys(cities).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="map-canvas-wrap">
            <RouteMap
              key={mapVersion}
              a={a}
              b={b}
              onPlace={place}
              initialCenter={cities[city]}
              interactive
              fitPoints={fitPoints}
            />
            <span className="map-instruction">
              {active === 'a' ? 'Placez le restaurant (A)' : 'Placez la destination (B)'}
            </span>
          </div>
          <div className="map-dialog-bottom">
            <details className="coordinate-entry">
              <summary>Saisir les coordonnées</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = new FormData(e.currentTarget);
                  const parsed = ['aLat', 'aLng', 'bLat', 'bLng'].map((k) => Number(values.get(k)));
                  if (
                    !parsed.every(Number.isFinite) ||
                    Math.abs(parsed[0]) > 85 ||
                    Math.abs(parsed[2]) > 85 ||
                    Math.abs(parsed[1]) > 180 ||
                    Math.abs(parsed[3]) > 180
                  ) {
                    setCoordinateError('Vérifiez les latitudes et longitudes.');
                    return;
                  }
                  setA({ lat: parsed[0], lng: parsed[1] });
                  setB({ lat: parsed[2], lng: parsed[3] });
                  setFitPoints(true);
                  setMapVersion((v) => v + 1);
                  setCoordinateError('');
                }}
              >
                {(['aLat', 'aLng', 'bLat', 'bLng'] as const).map((name, i) => (
                  <label key={name}>
                    {['Latitude A', 'Longitude A', 'Latitude B', 'Longitude B'][i]}
                    <input
                      name={name}
                      type="number"
                      step="any"
                      required
                      min={i % 2 === 0 ? -85 : -180}
                      max={i % 2 === 0 ? 85 : 180}
                      defaultValue={[a?.lat, a?.lng, b?.lat, b?.lng][i]}
                    />
                  </label>
                ))}
                <button type="submit">Placer les points</button>
              </form>
              {coordinateError && <p role="alert">{coordinateError}</p>}
            </details>
            <div className="map-confirm-row">
              <div>
                <strong>
                  {distance === null ? 'Deux points à choisir' : `${number(distance, 2)} km`}
                </strong>
                <p>
                  {distance !== null && !valid
                    ? 'Choisissez deux points distants de 50 m à 50 km.'
                    : 'Distance à vol d’oiseau, utilisée pour votre estimation.'}
                </p>
              </div>
              <button
                type="button"
                className="button"
                disabled={!valid}
                onClick={() => {
                  if (a && b && valid) {
                    onChange({ a, b });
                    setOpen(false);
                  }
                }}
              >
                Utiliser ce trajet <ArrowRight size={17} />
              </button>
            </div>
            <p className="map-keyboard-help">
              Clavier : flèches pour déplacer la carte, + / − pour zoomer, Entrée pour poser le
              point.
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
