import type { Metadata } from 'next';
import Image from 'next/image';
import { PredictionForm } from '@/features/prediction';
export const metadata: Metadata = { title: 'Estimer une livraison' };
export default function Page() {
  return (
    <main tabIndex={-1} id="contenu" className="prediction-workspace">
      <section className="prediction-banner">
        <Image
          src="/images/hero.webp"
          alt="Un livreur à scooter dans une ville ensoleillée."
          fill
          priority
          sizes="(max-width: 1100px) 100vw, 1040px"
        />
        <div className="banner-copy">
          <span className="eyebrow">PLANIFIER. LIVRER. ANTICIPER.</span>
          <h1>
            Prenez une longueur <span>d’avance.</span>
          </h1>
        </div>
      </section>
      <div className="workspace-heading">
        <h2>Estimer une livraison</h2>
        <span>Personnalisez les conditions de votre trajet</span>
      </div>
      <PredictionForm />
    </main>
  );
}
