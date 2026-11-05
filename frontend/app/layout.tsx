import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './dispatch.css';
import './maps.css';
import './refresh.css';
import { Shell } from '@/components/shell';
const jakarta = localFont({
  src: '../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2',
  variable: '--font-jakarta',
  display: 'swap',
  weight: '200 800',
});
export const metadata: Metadata = {
  title: { default: 'Delivery Time AI', template: '%s · Delivery Time AI' },
  description:
    'Une estimation éclairée de vos délais de livraison. Découvrez une expérience de prédiction fondée sur l’apprentissage automatique.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={jakarta.variable} data-theme="light">
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
