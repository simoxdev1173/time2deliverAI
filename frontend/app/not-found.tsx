import Link from 'next/link';
export default function NotFound() {
  return (
    <main tabIndex={-1} id="contenu" className="container page-main closing-section">
      <span className="eyebrow">404 · MAUVAISE DIRECTION</span>
      <h1>
        Reprenons
        <br />
        <span>le bon chemin.</span>
      </h1>
      <p>Cette page n’existe pas.</p>
      <Link href="/" className="button">
        Retour à l’accueil
      </Link>
    </main>
  );
}
