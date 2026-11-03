'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
export type ModelInfo = {
  available: boolean;
  metrics?: { mae: number; rmse: number; r2: number };
  rows?: number;
  test_rows?: number;
  categories?: Record<string, string[]>;
  ranges?: Record<string, { min: number; max: number }>;
  trained_at?: string;
  model_id?: string;
};
export function useModelInfo() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  useEffect(() => {
    const c = new AbortController();
    fetch('/api/model-info', { signal: c.signal })
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then(setInfo)
      .catch(() => {
        if (!c.signal.aborted) setInfo({ available: false });
      });
    return () => c.abort();
  }, []);
  return info;
}
export function ModelProof() {
  const info = useModelInfo();
  return (
    <div className="proof-panel">
      <div>
        <span className="eyebrow">LA CONFIANCE SE MESURE.</span>
        <h3>
          Des résultats.
          <br />
          En toute transparence.
        </h3>
        <p>Chaque indicateur provient d’un jeu de test tenu à l’écart de l’entraînement.</p>
        <Link className="text-link" href="/statistiques">
          Voir les performances <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="proof-metrics">
        {info?.available && info.metrics ? (
          <>
            <div>
              <strong>
                {info.metrics.mae.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
                <small> min</small>
              </strong>
              <span>Erreur absolue moyenne</span>
            </div>
            <div>
              <strong>
                {(info.metrics.r2 * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
                <small> %</small>
              </strong>
              <span>Variance expliquée sur le test</span>
            </div>
            <div>
              <strong>{info.rows?.toLocaleString('fr-FR')}</strong>
              <span>Livraisons analysées</span>
            </div>
          </>
        ) : (
          <div className="awaiting">
            <span className="status-dot amber" />
            <strong>
              {info === null ? 'Vérification du modèle…' : 'La transparence, dès le départ.'}
            </strong>
            <p>
              Les indicateurs seront publiés après l’entraînement sur les données réelles. Aucune
              performance n’est simulée.
            </p>
            <span className="small-note">Évaluation : MAE · RMSE · R²</span>
          </div>
        )}
      </div>
    </div>
  );
}
