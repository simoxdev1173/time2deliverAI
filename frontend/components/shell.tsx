import Link from 'next/link';
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Delivery Time <span className="brand-iq"> AI</span>
      <span className="brand-dot">.</span>
    </span>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/prediction" aria-label="Delivery Time AI, estimation">
            <Brand />
          </Link>
          <span className="workspace-label">Votre assistant de livraison</span>
        </div>
      </header>
      {children}
    </>
  );
}
