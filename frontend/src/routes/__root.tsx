import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { BottomTabs, TopNav } from "../components/diq/app-shell";
import { Mascot } from "../components/diq/mascot";
import { PlanProvider } from "../components/diq/plan-store";
import { chunkButtonClass, chunkButtonStyle } from "../components/diq/ui";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="flex max-w-sm flex-col items-center text-center">
        <Mascot mood="oops" className="w-40" />
        <h1 className="mt-4 text-[26px] leading-8 font-black">Cette page n'existe pas</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Le livreur a cherché partout, sans succès.
        </p>
        <Link to="/" className={chunkButtonClass("green", "mt-6")} style={chunkButtonStyle("green")}>
          Planifier une livraison
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="flex max-w-sm flex-col items-center text-center">
        <Mascot mood="oops" className="w-40" />
        <h1 className="mt-4 text-[26px] leading-8 font-black">Quelque chose a coincé</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          La page n'a pas pu s'afficher. Réessaie, ou repars de l'accueil.
        </p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className={chunkButtonClass("green", "mt-6")}
          style={chunkButtonStyle("green")}
        >
          Réessayer
        </button>
        <a href="/" className={chunkButtonClass("white", "mt-3")} style={chunkButtonStyle("white")}>
          Retour à l'accueil
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Time2Deliver AI — Estimation du temps de livraison" },
      { name: "description", content: "Estime le temps d'une livraison à Casablanca ou Rabat selon la distance, la météo et le trafic." },
      { name: "author", content: "Time2Deliver AI" },
      { property: "og:title", content: "Time2Deliver AI — Estimation du temps de livraison" },
      { property: "og:description", content: "Estime le temps d'une livraison à Casablanca ou Rabat selon la distance, la météo et le trafic." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800;900&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <PlanProvider>
        <div className="flex min-h-dvh flex-col bg-background text-foreground">
          <TopNav />
          <Outlet />
          <BottomTabs />
        </div>
      </PlanProvider>
    </QueryClientProvider>
  );
}
