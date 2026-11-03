import type { Metadata } from 'next';
import './globals.css';
import './dispatch.css';
import './maps.css';
import { Shell } from '@/components/shell';
export const metadata: Metadata = {
  title: { default: 'Delivery Time AI', template: '%s · Delivery Time AI' },
  description:
    'Une estimation éclairée de vos délais de livraison. Découvrez une expérience de prédiction fondée sur l’apprentissage automatique.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" data-theme="light">
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
