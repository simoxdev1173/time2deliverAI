'use client';
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CircleAlert, LoaderCircle, RotateCcw } from 'lucide-react';
import { number, translate } from '@/lib/labels';
import { ChoiceSelect } from '@/components/choice-select';
import { useModelInfo } from '@/components/status';
import { RouteMap } from '@/components/route-map';
import { RoutePicker } from '@/components/route-picker';
import { distanceKm, type DeliveryRoute } from '@/lib/geo';
import { arrivalAt, formatArrival } from '@/lib/arrival';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
type Inputs = {
  distance_km: number;
  weather: string;
  traffic: string;
  vehicle: string;
  order_hour: number;
  age: number;
  ratings: number;
  vehicle_condition: number;
  multiple_deliveries: number;
  festival: string;
  city: string;
  order_type: string;
};
const defaults: Inputs = {
  distance_km: 5,
  weather: 'Sunny',
  traffic: 'Medium',
  vehicle: 'scooter',
  order_hour: 12,
  age: 30,
  ratings: 4.5,
  vehicle_condition: 1,
  multiple_deliveries: 0,
  festival: 'No',
  city: 'Metropolitan',
  order_type: 'Meal',
};
const options: Record<string, string[]> = {
  weather: ['Sunny', 'Cloudy', 'Windy', 'Fog', 'Stormy', 'Sandstorms'],
  traffic: ['Low', 'Medium', 'High', 'Jam'],
  vehicle: ['scooter', 'motorcycle', 'electric_scooter', 'bicycle'],
  festival: ['No', 'Yes'],
  city: ['Metropolitan', 'Urban', 'Semi-Urban'],
  order_type: ['Meal', 'Snack', 'Drinks', 'Buffet'],
};
type Result = { prediction_minutes: number; model_id: string; warning?: string };

export function PredictionForm() {
  const modelInfo = useModelInfo();
  const [input, setInput] = useState<Inputs>(defaults);
  const [route, setRoute] = useState<DeliveryRoute | null>(null);
  const [departureDate, setDepartureDate] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reduce = useReducedMotion();
  function set<K extends keyof Inputs>(key: K, value: Inputs[K]) {
    setInput((old) => ({ ...old, [key]: value }));
    setResult(null);
    setError('');
  }
  function select(key: keyof Inputs, label: string) {
    const opts = options[key];
    return (
      <ChoiceSelect
        id={key}
        label={label}
        value={String(input[key])}
        values={opts}
        onChange={(value) => set(key, value)}
        disabled={loading}
      />
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (departureDate && !arrivalAt(departureDate, input.order_hour, 0)) {
      setError('Cette date ou cette heure de départ est invalide. Choisissez une autre heure.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Estimation indisponible.');
      if (!Number.isFinite(data.prediction_minutes) || data.prediction_minutes <= 0) {
        throw new Error('Réponse du modèle invalide.');
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion au modèle impossible.');
    } finally {
      setLoading(false);
    }
  }
  const maxDistance = 50;
  const arrival =
    result && departureDate
      ? arrivalAt(departureDate, input.order_hour, result.prediction_minutes)
      : null;
  const arrivalLabel = arrival ? formatArrival(arrival) : null;
  return (
    <div className="prediction-layout">
      <form onSubmit={submit} className="prediction-form" noValidate>
        <fieldset className="form-fieldset" disabled={loading}>
          <div className="form-section-title">
            <div>
              <h2>Votre livraison</h2>
              <p>Renseignez le trajet et les conditions de circulation.</p>
            </div>
          </div>
          <RoutePicker
            route={route}
            disabled={loading}
            onChange={(value) => {
              setRoute(value);
              set('distance_km', distanceKm(value.a, value.b));
            }}
          />
          <div className="distance-control">
            <label className="distance-label" htmlFor="distance">
              <span>Distance de livraison</span>
              <strong>
                {number(input.distance_km, 2)} <small>km</small>
              </strong>
            </label>
            <input
              id="distance"
              aria-describedby="distance-help"
              aria-valuetext={`${number(input.distance_km)} kilomètres`}
              type="range"
              min="0.05"
              max={maxDistance}
              step="0.05"
              value={input.distance_km}
              onChange={(e) => {
                setRoute(null);
                set('distance_km', +e.target.value);
              }}
            />
            <div className="range-labels">
              <span>50 m</span>
              <span>{maxDistance} km</span>
            </div>
            <p id="distance-help" className="field-help">
              {route
                ? 'Distance calculée entre vos points A et B.'
                : 'Ou réglez la distance manuellement, sans choisir de points.'}
            </p>
          </div>
          <div className="form-grid">
            {select('weather', 'Conditions météo')}
            {select('traffic', 'Densité du trafic')}
            <label className="field departure-date">
              <span>
                Date de départ <small>facultatif</small>
              </span>
              <input
                type="date"
                aria-label="Date de départ"
                value={departureDate}
                min="2020-01-01"
                max="2100-12-31"
                onChange={(e) => {
                  setDepartureDate(e.target.value);
                  setResult(null);
                  setError('');
                }}
              />
            </label>
            <div className="field order-time">
              <span id="order-time-label">
                Heure de commande <small>24 h</small>
              </span>
              <div className="time-picker" role="group" aria-labelledby="order-time-label">
                <Select
                  value={String(Math.floor(input.order_hour))}
                  onValueChange={(v) =>
                    set('order_hour', Number(v) + Math.round((input.order_hour % 1) * 60) / 60)
                  }
                  disabled={loading}
                >
                  <SelectTrigger aria-label="Heures">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 24 }, (_, h) => (
                      <SelectItem key={h} value={String(h)}>
                        {String(h).padStart(2, '0')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="time-colon">:</span>
                <Select
                  value={String(Math.round((input.order_hour % 1) * 60))}
                  onValueChange={(v) =>
                    set('order_hour', Math.floor(input.order_hour) + Number(v) / 60)
                  }
                  disabled={loading}
                >
                  <SelectTrigger aria-label="Minutes">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 60 }, (_, m) => (
                      <SelectItem key={m} value={String(m)}>
                        {String(m).padStart(2, '0')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <div className="form-section-title second">
            <div>
              <h2>Le livreur et sa tournée</h2>
              <p>Précisez le profil du livreur et son véhicule.</p>
            </div>
          </div>
          <div className="form-grid">
            {select('vehicle', 'Type de véhicule')}
            <ChoiceSelect
              id="vehicle_condition"
              label="État du véhicule"
              value={String(input.vehicle_condition)}
              values={['0', '1', '2', '3']}
              onChange={(value) => set('vehicle_condition', +value)}
              kind="condition"
              disabled={loading}
            />
            <label className="field">
              <span>Âge du livreur</span>
              <div className="input-unit">
                <input
                  type="number"
                  min="18"
                  max="65"
                  required
                  value={input.age}
                  onChange={(e) => set('age', +e.target.value)}
                />
                <span>ans</span>
              </div>
            </label>
            <ChoiceSelect
              id="multiple_deliveries"
              label="Autres livraisons en cours"
              value={String(input.multiple_deliveries)}
              values={['0', '1', '2', '3']}
              onChange={(value) => set('multiple_deliveries', +value)}
              kind="deliveries"
              disabled={loading}
            />
          </div>
          <details className="advanced">
            <summary>
              Paramètres complémentaires <span>Affiner le contexte</span>
            </summary>
            <div className="form-grid">
              <label className="field">
                <span>Note du livreur (sur 5)</span>
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="0.1"
                  value={input.ratings}
                  required
                  onChange={(e) => set('ratings', +e.target.value)}
                />
              </label>
              {select('festival', 'Période de festival')}
              {select('city', 'Environnement')}
              {select('order_type', 'Type de commande')}
            </div>
          </details>
          {error && (
            <div role="alert" className="error-message">
              <CircleAlert size={19} />
              <span>{error}</span>
            </div>
          )}
          <button type="submit" className="button predict-button" disabled={loading}>
            {loading ? (
              <>
                <LoaderCircle size={18} className="spin" />
                Analyse en cours…
              </>
            ) : (
              <>
                Prédire le temps de livraison <ArrowRight size={18} />
              </>
            )}
          </button>
        </fieldset>
      </form>
      <aside className="result-column">
        <div className="result-panel" aria-live="polite" aria-busy={loading}>
          <div className="result-topline">
            <div>
              <span className="eyebrow">FEUILLE DE ROUTE</span>
              <h2>Votre estimation</h2>
            </div>
          </div>
          <div className="result-route-map">
            <RouteMap
              key={route ? JSON.stringify(route) : 'empty'}
              a={route?.a || null}
              b={route?.b || null}
            />
            <span className="result-map-label">
              {route ? 'A → B · À vol d’oiseau' : 'Casablanca · Choisissez vos points A et B'}
            </span>
            {route && (
              <span className="result-map-distance">{number(input.distance_km, 2)} km</span>
            )}
          </div>
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="loading"
                className="result-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <LoaderCircle size={36} className="spin" />
                <h3>Calcul du délai…</h3>
                <p>Calcul par le modèle entraîné sur vos données.</p>
              </motion.div>
            ) : result ? (
              <motion.div
                key="result"
                className="result-content"
                initial={{ opacity: 0, y: reduce ? 0 : 15 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <span className="result-kicker">Estimation du modèle</span>
                <motion.div
                  className="result-number"
                  initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduce ? 0 : 0.45, delay: reduce ? 0 : 0.15 }}
                >
                  {number(result.prediction_minutes)}
                  <span>min</span>
                </motion.div>
                <p className="result-caption">durée de livraison estimée</p>
                {arrivalLabel && (
                  <div className="arrival-detail">
                    <span>Arrivée estimée</span>
                    <strong>{arrivalLabel.time}</strong>
                    <time dateTime={arrival!.toISOString()}>{arrivalLabel.day}</time>
                    <small>Heure de Casablanca / Rabat</small>
                  </div>
                )}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setResult(null);
                    setRoute(null);
                    setDepartureDate('');
                    setInput(defaults);
                    setError('');
                  }}
                >
                  <RotateCcw size={15} /> Nouvelle estimation
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="result-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <h3>Un trajet. Un délai estimé.</h3>
                <p>Complétez les conditions, puis lancez le calcul pour estimer votre livraison.</p>
              </motion.div>
            )}
          </AnimatePresence>
          <dl className="trip-recap">
            <div>
              <dt>Circulation</dt>
              <dd>{translate(input.traffic)}</dd>
            </div>
            <div>
              <dt>Départ</dt>
              <dd>
                {String(Math.floor(input.order_hour)).padStart(2, '0')}:
                {String(Math.round((input.order_hour % 1) * 60)).padStart(2, '0')}
              </dd>
            </div>
            <div>
              <dt>Véhicule</dt>
              <dd>{translate(input.vehicle)}</dd>
            </div>
          </dl>
          <div className="journey-caption" aria-label="Du restaurant à votre destination">
            <span>
              <b>A</b>
              Restaurant
            </span>
            <div className="journey-line">
              <span />
            </div>
            <span>
              <b>B</b>
              Destination
            </span>
          </div>
        </div>
        {modelInfo?.available && modelInfo.metrics && (
          <div className="model-summary">
            <span className="model-summary-title">Repères de fiabilité</span>
            <div>
              <p>
                <strong>
                  {number(modelInfo.metrics.mae)} <small>min</small>
                </strong>
                <span>Écart moyen observé sur le test</span>
              </p>
              <p>
                <strong>{modelInfo.rows?.toLocaleString('fr-FR')}</strong>
                <span>Livraisons analysées</span>
              </p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
