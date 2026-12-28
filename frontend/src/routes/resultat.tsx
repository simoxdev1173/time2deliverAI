import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { queryOptions, useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ChevronLeft, Clock, TriangleAlert } from "lucide-react";

import { Mascot } from "@/components/diq/mascot";
import { usePlan } from "@/components/diq/plan-store";
import {
  ChunkButton,
  OptionList,
  Sheet,
  TRAFFIC_ICONS,
  VEHICLE_ICONS,
  WEATHER_ICONS,
  chunkButtonClass,
  chunkButtonStyle,
} from "@/components/diq/ui";
import {
  CITIES,
  DEFAULT_CONDITIONS,
  DEFAULT_COURIER,
  REFERENCE_DISTANCE_KM,
  TRAFFICS,
  TRAFFIC_LABELS,
  TRAFFIC_PHRASES,
  VEHICLES,
  VEHICLE_LABELS,
  WEATHERS,
  WEATHER_LABELS,
  WEATHER_PHRASES,
  arrivalTime,
  checkDistance,
  clampCourier,
  estimateRange,
  formatDelta,
  formatKm,
  isCourierCustom,
  isOneOf,
  isTime,
  type CityName,
  type Factor,
  type FailureReason,
  type Scenario,
  type Traffic,
  type Vehicle,
  type Weather,
} from "@/lib/deliveryiq";
import { getEstimate, getExplanation, getPrediction } from "@/lib/deliveryiq.functions";
import { cn } from "@/lib/utils";

type ResultSearch = {
  d?: number;
  w?: Weather;
  t?: Traffic;
  v?: Vehicle;
  h?: string;
  c?: CityName;
  age?: number;
  r?: number;
  vc?: number;
  md?: number;
  f?: boolean;
};

function parseSearch(search: Record<string, unknown>): ResultSearch {
  const out: ResultSearch = {};
  const num = (key: string) => {
    const v = search[key];
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  };
  const d = num("d");
  if (d !== undefined) out.d = d;
  const w = search["w"];
  if (isOneOf(WEATHERS, w)) out.w = w;
  const t = search["t"];
  if (isOneOf(TRAFFICS, t)) out.t = t;
  const v = search["v"];
  if (isOneOf(VEHICLES, v)) out.v = v;
  const h = search["h"];
  if (isTime(h)) out.h = h;
  const c = search["c"];
  if (isOneOf(CITIES, c)) out.c = c;
  const age = num("age");
  if (age !== undefined) out.age = age;
  const r = num("r");
  if (r !== undefined) out.r = r;
  const vc = num("vc");
  if (vc !== undefined) out.vc = vc;
  const md = num("md");
  if (md !== undefined) out.md = md;
  if (typeof search["f"] === "boolean") out.f = search["f"];
  return out;
}

/** The scenario a result link describes; null when the link carries no distance. */
function toScenario(s: ResultSearch): Scenario | null {
  if (s.d === undefined) return null;
  return {
    distanceKm: s.d,
    weather: s.w ?? DEFAULT_CONDITIONS.weather,
    traffic: s.t ?? DEFAULT_CONDITIONS.traffic,
    vehicle: s.v ?? DEFAULT_CONDITIONS.vehicle,
    time: s.h ?? "12:00",
    ...clampCourier({
      age: s.age ?? DEFAULT_COURIER.age,
      ratings: s.r ?? DEFAULT_COURIER.ratings,
      vehicleCondition: s.vc ?? DEFAULT_COURIER.vehicleCondition,
      multipleDeliveries: s.md ?? DEFAULT_COURIER.multipleDeliveries,
      festival: s.f ?? DEFAULT_COURIER.festival,
    }),
  };
}

const distanceAccepted = (km: number) => {
  const check = checkDistance(km);
  return check !== "too_short" && check !== "too_long";
};

const estimateQuery = (scenario: Scenario) =>
  queryOptions({
    queryKey: ["estimate", scenario],
    queryFn: () => getEstimate({ data: scenario }),
    staleTime: (query) => (query.state.data?.ok ? 5 * 60_000 : 0),
    retry: false,
  });

export const Route = createFileRoute("/resultat")({
  validateSearch: parseSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context }) => {
    const scenario = toScenario(deps);
    if (scenario && distanceAccepted(scenario.distanceKm)) {
      await context.queryClient.ensureQueryData(estimateQuery(scenario));
    }
  },
  pendingMs: 150,
  pendingComponent: Calculating,
  head: () => ({
    meta: [
      { title: "Ton estimation — Time2Deliver AI" },
      {
        name: "description",
        content:
          "Temps de livraison estimé par le modèle Time2Deliver AI, avec l'heure d'arrivée et les raisons de ce temps.",
      },
      { property: "og:title", content: "Ton estimation — Time2Deliver AI" },
      {
        property: "og:description",
        content: "Temps de livraison estimé, heure d'arrivée et explication.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: () => (
    <Frame>
      <Problem reason="error" />
    </Frame>
  ),
  notFoundComponent: () => (
    <Frame>
      <EmptyResult />
    </Frame>
  ),
  component: ResultPage,
});

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 pt-2 pb-[110px] lg:max-w-[1040px] lg:px-8 lg:pt-6 lg:pb-12">
      <header className="flex h-14 items-center gap-3">
        <Link
          to="/"
          aria-label="Retour à la livraison"
          className="focus-ring grid h-11 w-11 place-items-center rounded-full border-2 border-b-4 border-line bg-card hover:bg-grey-soft"
        >
          <ChevronLeft size={22} strokeWidth={3} aria-hidden="true" />
        </Link>
        <h1 className="text-[20px] font-black">Ton estimation</h1>
      </header>
      {children}
    </main>
  );
}

function Calculating() {
  return (
    <Frame>
      <div role="status" className="flex flex-col items-center pt-10 text-center">
        <Mascot className="animate-ride w-44" />
        <p className="mt-6 text-[24px] leading-7 font-black">Le modèle calcule…</p>
        <p className="mt-2 max-w-xs text-[15px] text-muted-foreground">
          Il compare ta livraison à des milliers d'autres. S'il dormait, il lui faut jusqu'à une
          minute pour se réveiller.
        </p>
      </div>
    </Frame>
  );
}

function EmptyResult() {
  return (
    <div className="flex flex-col items-center pt-8 text-center">
      <Mascot className="w-44" />
      <h2 className="mt-5 text-[24px] leading-7 font-black">Pas encore d'estimation</h2>
      <p className="mt-2 max-w-xs text-[15px] text-muted-foreground">
        Indique un trajet et les conditions du moment pour voir le temps de livraison.
      </p>
      <Link
        to="/"
        className={chunkButtonClass("green", "mt-6 max-w-sm")}
        style={chunkButtonStyle("green")}
      >
        Planifier une livraison
      </Link>
    </div>
  );
}

const PROBLEMS: Record<FailureReason, { title: string; text: string }> = {
  not_configured: {
    title: "Le modèle n'est pas encore connecté",
    text: "Time2Deliver AI calcule ses temps avec un vrai modèle. Tant que son serveur n'est pas relié à l'application, aucune estimation n'est affichée : rien n'est inventé.",
  },
  unreachable: {
    title: "Le modèle ne répond pas",
    text: "Le serveur du modèle est injoignable pour le moment. Il met parfois un peu de temps à se réveiller : réessaie dans un instant.",
  },
  model_unavailable: {
    title: "Le modèle se prépare",
    text: "Le serveur répond, mais le modèle n'est pas encore chargé. Réessaie dans un instant.",
  },
  invalid: {
    title: "Ces valeurs ne passent pas",
    text: "Le modèle accepte des trajets de 50 m à 50 km. Vérifie la distance et les détails du livreur.",
  },
  error: {
    title: "Quelque chose a coincé",
    text: "L'estimation n'a pas pu être calculée. Réessaie dans un instant.",
  },
};

function Problem({
  reason,
  onRetry,
  retrying = false,
}: {
  reason: FailureReason;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const p = PROBLEMS[reason];
  return (
    <div role="alert" className="flex flex-col items-center pt-8 text-center">
      <Mascot mood="oops" className="w-44" />
      <h2 className="mt-5 text-[24px] leading-7 font-black">{p.title}</h2>
      <p className="mt-2 max-w-sm text-[15px] leading-[22px] text-muted-foreground">{p.text}</p>
      <div className="mt-6 flex w-full max-w-sm flex-col gap-3">
        {onRetry && reason !== "invalid" && (
          <ChunkButton onClick={onRetry} disabled={retrying}>
            {retrying ? "Le modèle se réveille…" : "Réessayer"}
          </ChunkButton>
        )}
        <Link
          to="/"
          className={chunkButtonClass(onRetry && reason !== "invalid" ? "white" : "green")}
          style={chunkButtonStyle(onRetry && reason !== "invalid" ? "white" : "green")}
        >
          Modifier la livraison
        </Link>
      </div>
    </div>
  );
}

function ResultPage() {
  const search = Route.useSearch();
  const scenario = useMemo(() => toScenario(search), [search]);
  if (!scenario) {
    return (
      <Frame>
        <EmptyResult />
      </Frame>
    );
  }
  if (!distanceAccepted(scenario.distanceKm)) {
    return (
      <Frame>
        <Problem reason="invalid" />
      </Frame>
    );
  }
  return (
    <Frame>
      <Result scenario={scenario} city={search.c ?? "Casablanca"} />
    </Frame>
  );
}

function Explanation({ scenario, modelId }: { scenario: Scenario; modelId: string }) {
  const [requested, setRequested] = useState(false);
  const explanation = useQuery({
    queryKey: ["explanation", scenario, modelId],
    queryFn: () => getExplanation({ data: scenario }),
    enabled: requested,
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = explanation.data;
  const factors = data?.ok && data.modelId === modelId ? data.breakdown : null;

  return (
    <div className="chunk px-5 pt-4 pb-3">
      <h2 className="mb-1 text-[18px] font-black">Pourquoi ce temps ?</h2>
      {factors ? (
        <>
          <ul>
            {factors.map((f) => (
              <FactorRow key={f.key} factor={f} scenario={scenario} />
            ))}
          </ul>
          <p className="border-t-2 border-line pt-3 pb-1 text-[12.5px] leading-[18px] text-muted-foreground">
            Écart calculé en reposant la question au modèle : par rapport à une météo et un trafic
            moyens, et à un trajet de {REFERENCE_DISTANCE_KM} km
            {factors.some((f) => f.key === "courier") ? ", avec un livreur type" : ""}.
          </p>
        </>
      ) : (
        <>
          <p role="status" className="py-3 text-[14px] leading-5 text-muted-foreground">
            {explanation.isFetching
              ? "Calcul des facteurs… Ton estimation est déjà prête."
              : requested
                ? "Le détail est indisponible pour le moment. Ton estimation reste valable."
                : "Découvre comment le trafic, la météo et la distance influencent ce temps."}
          </p>
          <button
            type="button"
            className="focus-ring rounded-lg py-2 text-[14px] font-black text-sky-ink disabled:opacity-50"
            disabled={explanation.isFetching}
            onClick={() => (requested ? void explanation.refetch() : setRequested(true))}
          >
            {explanation.isFetching
              ? "Calcul en cours…"
              : requested
                ? "Réessayer le détail"
                : "Voir les facteurs"}
          </button>
        </>
      )}
    </div>
  );
}

function Result({ scenario, city }: { scenario: Scenario; city: CityName }) {
  const query = useSuspenseQuery(estimateQuery(scenario));
  const navigate = useNavigate();
  const { reset } = usePlan();
  const [comparing, setComparing] = useState(false);
  const result = query.data;

  if (!result.ok) {
    return (
      <Problem
        reason={result.reason}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const range = estimateRange(result.minutes);
  const arrival = arrivalTime(scenario.time, result.minutes);
  const outside = checkDistance(scenario.distanceKm) === "outside_training";

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
      <section className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
        <div className="flex flex-col items-center pt-2 text-center">
          <div className="animate-pop grid h-40 w-44 place-items-center rounded-[28px] bg-green-soft">
            <Mascot mood="cheer" className="w-36" />
          </div>
          <p className="mt-4 font-display text-[76px] leading-none font-bold tracking-tight">
            <span data-testid="minutes">{Math.round(result.minutes)}</span>
            <span className="ml-1 text-[34px] font-semibold">min</span>
          </p>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Entre {range.low} et {range.high} min
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-[20px] bg-green px-5 py-4 text-primary-foreground shadow-[0_5px_0_var(--green-d)]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-background/25">
            <Clock size={22} strokeWidth={2.6} aria-hidden="true" />
          </span>
          <p className="min-w-0 flex-1 text-[16px] leading-5 font-extrabold">
            Arrivée prévue
            <span className="block text-[13px] font-bold">
              Départ {scenario.time}
              {arrival.nextDay ? " · arrivée le lendemain" : ""}
            </span>
          </p>
          <p className="font-display text-[30px] font-semibold">{arrival.time}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-2">
        <ul aria-label="Ta livraison" className="flex flex-wrap gap-2">
          {[
            `${city} · ${formatKm(scenario.distanceKm)}`,
            WEATHER_LABELS[scenario.weather],
            TRAFFIC_PHRASES[scenario.traffic],
            VEHICLE_LABELS[scenario.vehicle],
            ...(isCourierCustom(scenario) ? ["Livreur personnalisé"] : []),
          ].map((chip) => (
            <li
              key={chip}
              className="rounded-full border-2 border-line px-3 py-1 text-[13px] font-extrabold"
            >
              {chip}
            </li>
          ))}
        </ul>

        {(outside || result.warning) && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[18px] border-2 border-sun-d bg-sun-soft p-4 text-sun-ink"
          >
            <TriangleAlert className="mt-0.5 shrink-0" strokeWidth={2.6} aria-hidden="true" />
            <p className="text-[14px] leading-5 font-extrabold">
              {outside
                ? "Ce trajet sort de ce que le modèle a appris (1,5 à 21 km) : prends cette estimation avec prudence."
                : "Certaines valeurs sortent de ce que le modèle a appris : prends cette estimation avec prudence."}
            </p>
          </div>
        )}

        <Explanation key={JSON.stringify(scenario)} scenario={scenario} modelId={result.modelId} />

      </section>

      <div className="flex flex-col gap-3 pt-1 lg:col-start-1 lg:row-start-2">
        <ChunkButton
          onClick={() => {
            reset();
            void navigate({ to: "/" });
          }}
        >
          Nouvelle estimation
        </ChunkButton>
        <ChunkButton tone="white" onClick={() => setComparing(true)}>
          Comparer un autre scénario
        </ChunkButton>
      </div>

      <CompareSheet
        open={comparing}
        onOpenChange={setComparing}
        scenario={scenario}
        minutes={result.minutes}
        onAdopt={(next) => {
          setComparing(false);
          void navigate({
            to: "/resultat",
            search: (prev) => ({
              ...prev,
              w: next.weather,
              t: next.traffic,
              v: next.vehicle,
              h: next.time,
            }),
          });
        }}
      />
    </div>
  );
}

const FACTOR_DOT: Record<Factor["key"], string> = {
  traffic: "bg-sun",
  distance: "bg-sky",
  weather: "bg-green",
  courier: "bg-coral",
};

function FactorRow({ factor, scenario }: { factor: Factor; scenario: Scenario }) {
  const label =
    factor.key === "traffic"
      ? TRAFFIC_PHRASES[scenario.traffic]
      : factor.key === "distance"
        ? `Distance ${formatKm(scenario.distanceKm)}`
        : factor.key === "weather"
          ? WEATHER_PHRASES[scenario.weather]
          : "Profil du livreur";
  const rounded = Math.round(factor.delta);
  return (
    <li className="flex items-center gap-3 border-b-2 border-line py-3 last:border-b-0">
      <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", FACTOR_DOT[factor.key])} />
      <span className="min-w-0 flex-1 text-[15px] font-bold">{label}</span>
      <span
        className={cn(
          "shrink-0 rounded-full px-3 py-1 text-[13px] font-extrabold",
          rounded > 0
            ? "bg-sun-soft text-sun-ink"
            : rounded < 0
              ? "bg-green-soft text-green-ink"
              : "bg-grey-soft text-muted-foreground",
        )}
      >
        {formatDelta(factor.delta)}
      </span>
    </li>
  );
}

type Conditions = Pick<Scenario, "weather" | "traffic" | "vehicle" | "time">;

function CompareSheet({
  open,
  onOpenChange,
  scenario,
  minutes,
  onAdopt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scenario: Scenario;
  minutes: number;
  onAdopt: (next: Conditions) => void;
}) {
  const [draft, setDraft] = useState<Conditions>(scenario);
  const predict = useServerFn(getPrediction);
  const compare = useMutation({
    mutationFn: (next: Conditions) => predict({ data: { ...scenario, ...next } }),
  });

  const changes: string[] = [];
  if (draft.weather !== scenario.weather)
    changes.push(`${WEATHER_LABELS[scenario.weather]} → ${WEATHER_LABELS[draft.weather]}`);
  if (draft.traffic !== scenario.traffic)
    changes.push(`${TRAFFIC_PHRASES[scenario.traffic]} → ${TRAFFIC_PHRASES[draft.traffic]}`);
  if (draft.vehicle !== scenario.vehicle)
    changes.push(`${VEHICLE_LABELS[scenario.vehicle]} → ${VEHICLE_LABELS[draft.vehicle]}`);
  if (draft.time !== scenario.time) changes.push(`Départ ${scenario.time} → ${draft.time}`);

  const edit = (patch: Partial<Conditions>) => {
    setDraft((d) => ({ ...d, ...patch }));
    compare.reset();
  };
  const outcome = compare.data;
  const diff = outcome?.ok ? Math.round(outcome.minutes) - Math.round(minutes) : 0;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          compare.reset();
          setDraft(scenario);
        }
        onOpenChange(o);
      }}
      title="Et si ça changeait ?"
      description="Même trajet, autres conditions. Le modèle recalcule."
    >
      {outcome?.ok ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <div className="chunk p-3 text-center">
              <p className="text-[12px] font-extrabold text-muted-foreground">Ton scénario</p>
              <p className="font-display text-[34px] leading-10 font-bold">
                {Math.round(minutes)}
                <span className="ml-1 text-[16px] font-semibold">min</span>
              </p>
            </div>
            <ArrowRight className="text-muted-foreground" strokeWidth={3} aria-hidden="true" />
            <div className="chunk border-sky bg-sky-soft p-3 text-center">
              <p className="text-[12px] font-extrabold text-sky-ink">Autre scénario</p>
              <p
                className="font-display text-[34px] leading-10 font-bold"
                data-testid="other-minutes"
              >
                {Math.round(outcome.minutes)}
                <span className="ml-1 text-[16px] font-semibold">min</span>
              </p>
            </div>
          </div>
          <p
            role="status"
            className={cn(
              "rounded-full px-4 py-2 text-center text-[15px] font-black",
              diff > 0
                ? "bg-sun-soft text-sun-ink"
                : diff < 0
                  ? "bg-green-soft text-green-ink"
                  : "bg-grey-soft text-muted-foreground",
            )}
          >
            {diff === 0
              ? "Même durée, à la minute près"
              : `${Math.abs(diff)} min de ${diff > 0 ? "plus" : "moins"}`}
          </p>
          <ul className="flex flex-col gap-1 text-[14px] text-muted-foreground">
            {changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <ChunkButton onClick={() => onAdopt(draft)}>Garder ce scénario</ChunkButton>
          <ChunkButton tone="white" onClick={() => compare.reset()}>
            Essayer autre chose
          </ChunkButton>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Group title="Météo">
            <OptionList
              compact
              label="Météo"
              value={draft.weather}
              onChange={(weather) => edit({ weather })}
              options={WEATHERS.map((w) => ({
                value: w,
                label: WEATHER_LABELS[w],
                icon: WEATHER_ICONS[w],
              }))}
            />
          </Group>
          <Group title="Trafic">
            <OptionList
              compact
              label="Trafic"
              value={draft.traffic}
              onChange={(traffic) => edit({ traffic })}
              options={TRAFFICS.map((t) => ({
                value: t,
                label: TRAFFIC_LABELS[t],
                icon: TRAFFIC_ICONS[t],
              }))}
            />
          </Group>
          <Group title="Véhicule">
            <OptionList
              compact
              label="Véhicule"
              value={draft.vehicle}
              onChange={(vehicle) => edit({ vehicle })}
              options={VEHICLES.map((v) => ({
                value: v,
                label: VEHICLE_LABELS[v],
                icon: VEHICLE_ICONS[v],
              }))}
            />
          </Group>
          <label className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-extrabold text-muted-foreground">
              Heure de départ
            </span>
            <input
              type="time"
              value={draft.time}
              onChange={(e) => isTime(e.target.value) && edit({ time: e.target.value })}
              className="h-12 rounded-[14px] border-2 border-b-4 border-line bg-card px-3 font-display text-[20px] font-semibold focus:border-sky focus:outline-hidden"
            />
          </label>
          {(compare.isError || (outcome && !outcome.ok)) && (
            <p role="alert" className="rounded-[14px] bg-coral-soft p-3 text-[14px] text-coral-ink">
              {outcome && !outcome.ok
                ? PROBLEMS[outcome.reason].title
                : "La comparaison n'a pas abouti"}
              . Réessaie dans un instant.
            </p>
          )}
          <ChunkButton
            disabled={changes.length === 0 || compare.isPending}
            onClick={() => compare.mutate(draft)}
          >
            {compare.isPending ? "Le modèle calcule…" : "Comparer"}
          </ChunkButton>
          {changes.length === 0 && (
            <p className="text-center text-[13px] text-muted-foreground">
              Change au moins une condition pour comparer.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-extrabold text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}
