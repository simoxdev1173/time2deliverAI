import { Link, useRouterState } from "@tanstack/react-router";
import { ChartNoAxesColumn, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import { Logo } from "./mascot";

const TABS = [
  { to: "/", label: "Estimer", Icon: MapPin },
  { to: "/analyses", label: "Analyses", Icon: ChartNoAxesColumn },
] as const;

function useActiveTab() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return pathname.startsWith("/analyses") ? "/analyses" : "/";
}

/** Top bar on every screen; tab links move to the bottom bar below lg. */
export function TopNav() {
  const active = useActiveTab();
  return (
    <header className="sticky top-0 z-40 border-b-2 border-line bg-background">
      <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <Link to="/" className="focus-ring rounded-[12px]" aria-label="Time2Deliver AI, accueil">
          <Logo />
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-2 lg:flex">
          {TABS.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              aria-current={active === to ? "page" : undefined}
              className={cn(
                "focus-ring flex h-12 items-center gap-2 rounded-[14px] border-2 px-5 text-[15px] font-black tracking-wide uppercase",
                active === to
                  ? "border-sky bg-sky-soft text-sky-ink"
                  : "border-transparent text-muted-foreground hover:bg-grey-soft",
              )}
            >
              <Icon size={20} strokeWidth={2.6} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** Floating capsule tab bar on phones and tablets in portrait. */
export function BottomTabs() {
  const active = useActiveTab();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-5 lg:hidden">
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto mx-auto flex h-[62px] max-w-[608px] items-center justify-around rounded-full border-2 border-line bg-background px-2"
      >
        {TABS.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            aria-current={active === to ? "page" : undefined}
            className={cn(
              "focus-ring flex h-12 min-w-[120px] flex-col items-center justify-center rounded-full px-5",
              active === to ? "bg-sky-soft text-sky-ink" : "text-muted-foreground",
            )}
          >
            <Icon size={22} strokeWidth={2.6} aria-hidden="true" />
            <span className="text-[11px] leading-4 font-black">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
