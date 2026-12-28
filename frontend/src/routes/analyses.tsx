import { useState } from "react";
import type { ReactNode } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Crown } from "lucide-react";

import { Mascot } from "@/components/diq/mascot";
import {
  FEATURE_LABELS,
  TRAFFICS,
  TRAFFIC_LABELS,
  WEATHERS,
  WEATHER_LABELS,
  formatNumber,
  isOneOf,
  modelLabel,
  type Analytics,
} from "@/lib/deliveryiq";
import { getAnalytics } from "@/lib/deliveryiq.functions";
import { cn } from "@/lib/utils";

const analyticsQuery = queryOptions({
  queryKey: ["analytics"],
  queryFn: () => getAnalytics(),
  staleTime: 5 * 60_000,
});

export const Route = createFileRoute("/analyses")({
  loader: ({ context }) => context.queryClient.ensureQueryData(analyticsQuery),
  head: () => ({
    meta: [
      { title: "Comment le modèle pense — Time2Deliver AI" },
      {
        name: "description",
        content:
          "Précision du modèle Time2Deliver AI, facteurs qui comptent le plus, effet du trafic et de la météo, et comparaison des modèles testés.",
      },
      { property: "og:title", content: "Comment le modèle pense — Time2Deliver AI" },
      {
        property: "og:description",
        content: "En moyenne, le modèle se trompe de 3 minutes. Voici pourquoi et comment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingMs: 150,
  pendingComponent: () => (
    <main
      role="status"
      className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-center px-5 pt-16 pb-[110px] text-center"
    >
      <Mascot className="animate-ride w-44" />
      <p className="mt-6 text-[24px] leading-7 font-black">Le modèle se réveille…</p>
      <p className="mt-2 max-w-xs text-[15px] text-muted-foreground">
        Ses chiffres arrivent. La première fois, ça peut prendre jusqu'à une minute.
      </p>
    </main>
  ),
  errorComponent: () => (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-10 pb-[110px] text-center">
      <Mascot mood="oops" className="mx-auto w-40" />
      <h1 className="mt-4 text-[24px] font-black">Les analyses n'ont pas pu s'afficher</h1>
      <p className="mt-2 text-muted-foreground">Recharge la page pour réessayer.</p>
    </main>
  ),
  notFoundComponent: () => null,
  component: AnalysesPage,
});

function AnalysesPage() {
  const { data } = useSuspenseQuery(analyticsQuery);
  const models = [...data.models].sort((a, b) => a.mae - b.mae);

  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-6 pb-[110px] lg:max-w-[1160px] lg:px-8 lg:pt-10 lg:pb-12">
      <h1 className="text-[30px] leading-[34px] font-black tracking-tight">
        Comment le modèle pense
      </h1>
      <p
        className={cn(
          "mt-3 inline-block rounded-full px-3 py-1 text-[13px] font-extrabold",
          data.source === "live" ? "bg-green-soft text-green-ink" : "bg-sun-soft text-sun-ink",
        )}
      >
        {data.source === "live"
          ? "Chiffres reçus du modèle en direct"
          : "Modèle non connecté : chiffres de référence de son évaluation"}
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <section className="relative flex items-center gap-3 overflow-hidden rounded-[24px] bg-sun p-6 pr-3 shadow-[0_5px_0_var(--sun-d)]">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-black tracking-[0.12em] text-sun-ink uppercase">
              En moyenne
            </p>
            <p className="mt-2 text-[22px] leading-[28px] font-black sm:text-[24px]">
              on se trompe de
              <span className="mt-1 block font-display text-[56px] leading-none font-bold">
                {formatNumber(data.mae)} min
              </span>
            </p>
          </div>
          <Mascot onSun className="w-28 sm:w-36" />
        </section>

        <div className="grid grid-cols-3 gap-2 lg:gap-3">
          <Stat value={formatNumber(data.rows)} label="livraisons" />
          <Stat value={`R² ${formatNumber(data.r2, 2)}`} label="précision" />
          <Stat value={String(data.models.length)} label="modèles testés" />
        </div>

        <Importance items={data.importance} />

        <Card title="Trafic et temps moyen">
          <Columns
            unit
            items={data.traffic.map((t) => ({
              label: isOneOf(TRAFFICS, t.key) ? TRAFFIC_LABELS[t.key] : t.key,
              value: t.minutes,
              text: formatNumber(t.minutes),
            }))}
          />
        </Card>

        <Card title="Météo et temps moyen">
          <ul className="flex flex-col gap-3 text-[14px] font-extrabold">
            {[...data.weather]
              .sort((a, b) => a.minutes - b.minutes)
              .map((w, _, all) => {
                const max = Math.max(...all.map((x) => x.minutes));
                return (
                  <li key={w.key}>
                    <div className="mb-1 flex justify-between gap-3">
                      <span>{isOneOf(WEATHERS, w.key) ? WEATHER_LABELS[w.key] : w.key}</span>
                      <span>{formatNumber(w.minutes)} min</span>
                    </div>
                    <Bar ratio={w.minutes / max} tone="bg-sun" />
                  </li>
                );
              })}
          </ul>
        </Card>

        <Card title="Combien de temps durent les livraisons">
          <Columns
            small
            items={data.distribution.map((b) => ({
              label: b.name,
              value: b.count,
              text: "",
            }))}
          />
          <p className="mt-3 text-[13px] leading-[18px] text-muted-foreground">
            Nombre de livraisons par tranche de 5 minutes. La plupart durent entre 15 et 30 min.
          </p>
        </Card>

        <Card title="Modèles comparés" className="lg:col-span-2">
          <ul className="flex flex-col gap-1 text-[15px] font-extrabold">
            {models.map((m, i) => (
              <li
                key={m.name}
                className={cn(
                  "flex items-center gap-3 rounded-[16px] px-3 py-3",
                  i === 0 && "bg-sun-soft",
                )}
              >
                {i === 0 ? (
                  <Crown
                    size={20}
                    strokeWidth={2.4}
                    className="shrink-0 fill-sun text-ink"
                    aria-label="Meilleur modèle"
                  />
                ) : (
                  <span className="w-5 shrink-0" />
                )}
                <span className="min-w-0 flex-1">{modelLabel(m.name)}</span>
                <span className="hidden text-[13px] text-muted-foreground sm:inline">
                  R² {formatNumber(Math.max(0, m.r2), 2)}
                </span>
                <span
                  className={cn(
                    "w-[84px] text-right font-display text-[16px] font-semibold",
                    i !== 0 && "text-muted-foreground",
                  )}
                >
                  {formatNumber(m.mae, 2)} min
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] leading-[18px] text-muted-foreground">
            Erreur moyenne sur {formatNumber(data.testRows)} livraisons que les modèles n'avaient
            jamais vues. Plus c'est bas, mieux c'est.
          </p>
        </Card>
      </div>

      <p className="mt-6 text-center text-[12.5px] leading-snug text-muted-foreground">
        Données : Food Delivery Dataset (Kaggle, Gaurav Malik) — {formatNumber(data.rows)}{" "}
        livraisons retenues
        {data.initialRows ? ` sur ${formatNumber(data.initialRows)}` : ""}. Modèle entraîné sur des
        livraisons en Inde — précision non vérifiée au Maroc.
      </p>
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="chunk flex flex-col items-center justify-center px-1 py-3 text-center">
      <p className="font-display text-[18px] leading-6 font-semibold whitespace-nowrap lg:text-[28px] lg:leading-9">{value}</p>
      <p className="text-[12px] leading-4 text-muted-foreground lg:text-[14px] lg:leading-5">{label}</p>
    </div>
  );
}

function Card({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("chunk p-5", className)}>
      <h2 className="mb-4 text-[19px] leading-6 font-black">{title}</h2>
      {children}
    </section>
  );
}

function Bar({ ratio, tone = "bg-sky" }: { ratio: number; tone?: string }) {
  return (
    <div className="h-4 rounded-full bg-grey-soft">
      <div
        className={cn("h-4 rounded-full", tone)}
        style={{ width: `${Math.max(ratio > 0 ? 3 : 0, Math.min(100, ratio * 100))}%` }}
      />
    </div>
  );
}

function Importance({ items }: { items: Analytics["importance"] }) {
  const [all, setAll] = useState(false);
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const max = sorted[0]?.value ?? 1;
  const shown = all ? sorted : sorted.slice(0, 5);
  const percent = (v: number) =>
    v >= 0.01 ? `${formatNumber(v * 100)}%` : v > 0 ? "< 1%" : "0%";
  return (
    <Card title="Ce qui compte le plus">
      <ul id="importance-list" className="flex flex-col gap-3 text-[14px] font-extrabold">
        {shown.map((f) => (
          <li key={f.key}>
            <div className="mb-1 flex justify-between gap-3">
              <span>{FEATURE_LABELS[f.key] ?? f.key}</span>
              <span>{percent(f.value)}</span>
            </div>
            <Bar ratio={f.value / max} />
          </li>
        ))}
      </ul>
      {sorted.length > 5 && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls="importance-list"
          onClick={() => setAll((v) => !v)}
          className="focus-ring mt-3 min-h-11 cursor-pointer rounded-[8px] text-[14px] font-black text-sky-ink underline-offset-4 hover:underline"
        >
          {all ? "Voir moins" : `Voir les ${sorted.length} facteurs`}
        </button>
      )}
    </Card>
  );
}

function Columns({
  items,
  unit = false,
  small = false,
}: {
  items: { label: string; value: number; text: string }[];
  unit?: boolean;
  small?: boolean;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className={cn("flex items-end justify-between", small ? "gap-1.5" : "gap-3")}>
      {items.map((item, i) => {
        const top = item.value === max;
        return (
          <li key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            {item.text && (
              <span className="text-[14px] font-black whitespace-nowrap">
                {item.text}
                {unit && i === items.length - 1 ? " min" : ""}
              </span>
            )}
            <div
              className={cn(
                "w-full",
                small ? "rounded-[8px]" : "rounded-2xl",
                top ? "bg-sky" : "bg-sky/45",
              )}
              style={{ height: `${Math.max(4, (item.value / max) * 130)}px` }}
              role="img"
              aria-label={`${item.label} : ${formatNumber(item.value)}`}
            />
            <span
              className={cn(
                "text-muted-foreground",
                small ? "text-[10px] font-extrabold" : "text-[12px] font-extrabold",
              )}
            >
              {item.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
