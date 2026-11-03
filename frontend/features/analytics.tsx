'use client';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ReferenceLine,
} from 'recharts';
import { translate, number } from '@/lib/labels';
type Point = { actual: number; predicted: number; distance: number; time: number };
type Report = {
  rows: number;
  test_rows: number;
  trained_at: string;
  model_id: string;
  distribution: { name: string; count: number }[];
  traffic: { name: string; minutes: number }[];
  weather: { name: string; minutes: number }[];
  feature_importance: { name: string; importance: number }[];
  scatter: Point[];
  comparison: { name: string; mae: number; rmse: number; r2: number }[];
  cleaning: Record<string, number>;
  split_method: string;
};
function Frame({
  title,
  description,
  children,
  className = '',
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={`chart-frame ${className}`}>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="chart-body">{children}</div>
    </article>
  );
}
const tipStyle = {
  background: 'var(--background)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  color: 'var(--text)',
  fontSize: 12,
};
export function Analytics() {
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/analytics', { signal: c.signal })
      .then(async (r) => {
        if (!r.ok)
          throw new Error(
            r.status === 503
              ? 'Les analyses seront disponibles après l’import du CSV et l’entraînement du modèle.'
              : 'Le service d’analyse est indisponible. Vérifiez que l’API est démarrée.',
          );
        return r.json();
      })
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [retry]);
  if (loading)
    return (
      <div role="status" className="analytics-loading">
        <LoaderCircle className="spin" /> Chargement des analyses réelles…
      </div>
    );
  if (!data || error)
    return (
      <div className="analytics-empty">
        <div className="analytics-empty-copy">
          <span className="status-label">
            <CircleAlert size={16} /> DONNÉES EN ATTENTE
          </span>
          <h2>
            Les preuves avant
            <br />
            <span>les chiffres.</span>
          </h2>
          <p>{error}</p>
          <p>
            Les distributions, les comparaisons et la précision apparaîtront ici à partir des
            résultats réellement calculés.
          </p>
          <button className="text-link" onClick={() => setRetry((x) => x + 1)}>
            <RefreshCw size={15} /> Vérifier à nouveau
          </button>
          <Link className="button" href="/intelligence">
            Comprendre l’évaluation <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="analytics-empty-image">
          <Image
            src="/images/analytics.webp"
            alt="Maquette blanche d’une ville parcourue par un itinéraire bleu."
            fill
            sizes="(max-width:760px) 100vw, 55vw"
          />
        </div>
      </div>
    );
  const axis = { tick: { fill: 'var(--muted)', fontSize: 11 }, axisLine: false, tickLine: false };
  const translated = (arr: { name: string; minutes: number }[]) =>
    arr.map((d) => ({ ...d, name: translate(d.name) }));
  return (
    <>
      <div className="analytics-meta">
        <span>
          <span className="status-dot" /> ANALYSE ISSUE DU MODÈLE ENTRAÎNÉ
        </span>
        <span>
          {new Date(data.trained_at).toLocaleDateString('fr-FR')} · Version {data.model_id}
        </span>
      </div>
      <div className="metric-row">
        <div>
          <strong>{number(data.rows, 0)}</strong>
          <span>Livraisons retenues</span>
        </div>
        <div>
          <strong>
            {number(data.comparison[1].mae)} <small>min</small>
          </strong>
          <span>Erreur absolue moyenne · forêt</span>
        </div>
        <div>
          <strong>
            {number(data.comparison[1].rmse)} <small>min</small>
          </strong>
          <span>Erreur quadratique · forêt</span>
        </div>
        <div>
          <strong>{number(data.comparison[1].r2, 3)}</strong>
          <span>R² sur {number(data.test_rows, 0)} observations</span>
        </div>
      </div>
      <div className="chart-grid">
        <Frame
          title="Chaque livraison a son rythme."
          description="Distribution des délais observés dans les données nettoyées."
          className="chart-wide"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.distribution}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="name"
                {...axis}
                label={{ value: 'Durée (min)', position: 'insideBottom', offset: -4, fontSize: 11 }}
              />
              <YAxis {...axis} />
              <Tooltip
                contentStyle={tipStyle}
                formatter={(v) => [number(Number(v), 0), 'Livraisons']}
              />
              <Bar
                isAnimationActive={!reduceMotion}
                dataKey="count"
                fill="#0071e3"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Frame>
        <Frame
          title="Le trafic change la donne."
          description="Durée moyenne selon la densité de circulation (minutes)."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={translated(data.traffic)}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" {...axis} />
              <YAxis {...axis} />
              <Tooltip
                contentStyle={tipStyle}
                formatter={(v) => [`${number(Number(v))} min`, 'Durée moyenne']}
              />
              <Bar
                isAnimationActive={!reduceMotion}
                dataKey="minutes"
                fill="#0071e3"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Frame>
        <Frame
          title="La météo entre en jeu."
          description="Durée moyenne par condition météo (minutes)."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={translated(data.weather)} layout="vertical" margin={{ left: 16 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" {...axis} />
              <YAxis type="category" width={110} dataKey="name" {...axis} />
              <Tooltip
                contentStyle={tipStyle}
                formatter={(v) => [`${number(Number(v))} min`, 'Durée moyenne']}
              />
              <Bar
                isAnimationActive={!reduceMotion}
                dataKey="minutes"
                fill="#719bc4"
                radius={[0, 5, 5, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Frame>
        <Frame
          title="La distance ne dit pas tout."
          description="Échantillon réel : distance à vol d’oiseau et durée observée."
        >
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ bottom: 14, left: 5 }}>
              <CartesianGrid stroke="var(--border)" />
              <XAxis type="number" dataKey="distance" name="Distance" unit=" km" {...axis} />
              <YAxis type="number" dataKey="time" name="Durée" unit=" min" {...axis} />
              <Tooltip contentStyle={tipStyle} formatter={(v, n) => [number(Number(v)), n]} />
              <Scatter
                isAnimationActive={!reduceMotion}
                data={data.scatter}
                fill="#0071e3"
                fillOpacity={0.45}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </Frame>
        <Frame
          title="Ce que la forêt utilise."
          description="Importance des variables, agrégée avant encodage. Une association n’est pas une causalité."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.feature_importance.map((d) => ({
                ...d,
                name: translate(d.name),
                importance: d.importance * 100,
              }))}
              layout="vertical"
              margin={{ left: 10 }}
            >
              <XAxis type="number" {...axis} unit=" %" />
              <YAxis type="category" dataKey="name" width={145} {...axis} />
              <Tooltip
                contentStyle={tipStyle}
                formatter={(v) => [`${number(Number(v))} %`, 'Importance']}
              />
              <Bar
                isAnimationActive={!reduceMotion}
                dataKey="importance"
                fill="#0071e3"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Frame>
        <Frame
          title="L’estimation face à la réalité."
          description="Jeu de test uniquement. La diagonale représente une estimation parfaite."
        >
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart>
              <CartesianGrid stroke="var(--border)" />
              <XAxis type="number" dataKey="actual" name="Durée observée" unit=" min" {...axis} />
              <YAxis type="number" dataKey="predicted" name="Durée prédite" unit=" min" {...axis} />
              <Tooltip contentStyle={tipStyle} formatter={(v, n) => [number(Number(v)), n]} />
              <ReferenceLine
                segment={[
                  { x: 0, y: 0 },
                  { x: 60, y: 60 },
                ]}
                stroke="#6e6e73"
                strokeDasharray="4 4"
              />
              <Scatter
                isAnimationActive={!reduceMotion}
                data={data.scatter}
                fill="#0071e3"
                fillOpacity={0.45}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </Frame>
      </div>
      <section className="model-comparison">
        <span className="eyebrow">UNE RÉFÉRENCE POUR COMPARER.</span>
        <h2>
          Deux modèles.
          <br />
          <span>Le même jeu de test.</span>
        </h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Modèle</th>
                <th>MAE (min) ↓</th>
                <th>RMSE (min) ↓</th>
                <th>R² ↑</th>
              </tr>
            </thead>
            <tbody>
              {data.comparison.map((m) => (
                <tr key={m.name}>
                  <th>{m.name}</th>
                  <td>{number(m.mae, 2)}</td>
                  <td>{number(m.rmse, 2)}</td>
                  <td>{number(m.r2, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="field-help">
          Une erreur plus faible est préférable. Le R² n’est pas un pourcentage de prédictions
          exactes.
        </p>
        <details className="method-details">
          <summary>Méthode et nettoyage des données</summary>
          <p>{data.split_method}</p>
          <ul>
            {Object.entries(data.cleaning).map(([k, v]) => (
              <li key={k}>
                {translate(k)} : {number(v, 0)}
              </li>
            ))}
          </ul>
          <p>
            Distance de Haversine, sans itinéraire routier. Les imputations et l’encodage sont
            ajustés sur l’entraînement uniquement. Les données indiennes ne garantissent pas une
            généralisation à d’autres régions.
          </p>
        </details>
      </section>
    </>
  );
}
