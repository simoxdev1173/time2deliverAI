import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Check, ChevronDown, Clock, Sun, TriangleAlert, Unplug } from "lucide-react";

import { Mascot } from "@/components/diq/mascot";
import { usePlan } from "@/components/diq/plan-store";
import { RouteMap } from "@/components/diq/route-map";
import {
  ChunkButton,
  OptionList,
  ScooterIcon,
  Sheet,
  TRAFFIC_ICONS,
  TrafficIcon,
  VEHICLE_ICONS,
  WEATHER_ICONS,
} from "@/components/diq/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  API_LIMITS,
  CITIES,
  CITY_CENTERS,
  DEFAULT_COURIER,
  TRAFFICS,
  TRAFFIC_LABELS,
  VEHICLES,
  VEHICLE_LABELS,
  WEATHERS,
  WEATHER_LABELS,
  checkDistance,
  formatKm,
  haversineKm,
  isCourierCustom,
  isOneOf,
  isTime,
  nowInCasablanca,
  type CityName,
  type CourierDetails,
  type LatLng,
} from "@/lib/deliveryiq";
import { getModelStatus } from "@/lib/deliveryiq.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Planifier une livraison — Time2Deliver AI" },
      {
        name: "description",
        content:
          "Place le restaurant et le client sur la carte de Casablanca ou Rabat, choisis la météo et le trafic, et obtiens le temps de livraison estimé.",
      },
      { property: "og:title", content: "Planifier une livraison — Time2Deliver AI" },
      {
        property: "og:description",
        content: "Estime le temps d'une livraison à Casablanca ou Rabat en quelques touches.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlanPage,
});

type Picker = "weather" | "traffic" | "vehicle" | "time" | null;

function PlanPage() {
  const { plan, update } = usePlan();
  const navigate = useNavigate();
  const [active, setActive] = useState<"a" | "b">("a");
  const [picker, setPicker] = useState<Picker>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const fetchStatus = useServerFn(getModelStatus);
  const status = useQuery({
    queryKey: ["model-status"],
    queryFn: () => fetchStatus(),
    staleTime: 60_000,
    retry: false,
  });

  const manualValue = Number(plan.manualKm.replace(",", "."));
  const distance: number | null = plan.manual
    ? plan.manualKm.trim() !== "" && Number.isFinite(manualValue)
      ? manualValue
      : null
    : plan.a && plan.b
      ? haversineKm(plan.a, plan.b)
      : null;
  const check = distance === null ? null : checkDistance(distance);
  const canEstimate = distance !== null && check !== "too_short" && check !== "too_long";

  const place = (which: "a" | "b", point: LatLng) => {
    update(which === "a" ? { a: point } : { b: point });
    if (which === "a" && !plan.b) setActive("b");
    if (which === "b" && !plan.a) setActive("a");
  };

  const setCity = (city: CityName) => {
    if (city === plan.city) return;
    update({ city, a: null, b: null });
    setActive("a");
  };

  const hint = plan.manual
    ? "Distance saisie à la main : la carte n'est pas utilisée."
    : !plan.a && !plan.b
      ? "Touche la carte pour placer le restaurant (A)."
      : !plan.b
        ? "Touche maintenant la carte pour placer le client (B)."
        : !plan.a
          ? "Touche la carte pour placer le restaurant (A)."
          : "Fais glisser A ou B pour ajuster. Distance à vol d'oiseau.";

  const estimate = () => {
    if (distance === null || !canEstimate) return;
    const c = plan.courier;
    void navigate({
      to: "/resultat",
      search: {
        d: Math.round(distance * 100) / 100,
        w: plan.weather,
        t: plan.traffic,
        v: plan.vehicle,
        h: plan.time ?? nowInCasablanca(),
        c: plan.city,
        ...(isCourierCustom(c)
          ? {
              age: c.age,
              r: c.ratings,
              vc: c.vehicleCondition,
              md: c.multipleDeliveries,
              f: c.festival,
            }
          : {}),
      },
    });
  };

  const cityMenu = <CityMenu city={plan.city} onChange={setCity} />;

  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-4 pb-[190px] lg:max-w-[1160px] lg:px-8 lg:pt-8 lg:pb-12">
      <div className="flex items-center justify-end pb-5 lg:hidden">
        {cityMenu}
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8">
        <section className="chunk flex items-center gap-3 p-4 pr-2 lg:col-start-2">
          <h1 className="flex-1 text-[24px] leading-[28px] font-black">
            Où livre-t-on aujourd'hui ?
          </h1>
          <Mascot />
        </section>

        {status.data && status.data !== "connected" && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[18px] border-2 border-sun-d bg-sun-soft p-4 lg:col-start-2"
          >
            <Unplug className="mt-0.5 shrink-0 text-sun-ink" strokeWidth={2.6} aria-hidden="true" />
            <div>
              <p className="text-[16px] leading-5 font-black">
                {status.data === "not_configured"
                  ? "Le modèle n'est pas encore connecté"
                  : status.data === "model_unavailable"
                    ? "Le modèle se prépare"
                    : "Le modèle ne répond pas pour l'instant"}
              </p>
              <p className="mt-1 text-[14px] leading-5 text-sun-ink">
                Tu peux préparer ta livraison, mais aucune estimation ne sera affichée tant que le
                modèle n'est pas joignable.
              </p>
            </div>
          </div>
        )}

        <section
          aria-label="Trajet"
          className="chunk overflow-hidden lg:sticky lg:top-[104px] lg:col-start-1 lg:row-span-6 lg:row-start-1"
        >
          <div className="diq-map relative h-[240px] bg-map sm:h-[320px] lg:h-[430px]">
            <ClientOnly fallback={null}>
              <RouteMap
                center={CITY_CENTERS[plan.city]}
                a={plan.a}
                b={plan.b}
                active={active}
                showDistance={!plan.manual}
                onPlace={place}
              />
            </ClientOnly>
            <div className="absolute top-3 right-3 z-[500] hidden lg:block">{cityMenu}</div>
          </div>
          <div className="flex flex-col gap-3 border-t-2 border-line p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <PointButton
                letter="A"
                label="Restaurant"
                placed={plan.a !== null}
                active={active === "a"}
                onClick={() => setActive("a")}
              />
              <button
                type="button"
                aria-label="Inverser le restaurant et le client"
                disabled={!plan.a && !plan.b}
                onClick={() => update({ a: plan.b, b: plan.a })}
                className="focus-ring grid h-12 w-12 cursor-pointer place-items-center rounded-full border-2 border-b-4 border-line bg-card text-ink hover:bg-grey-soft disabled:cursor-not-allowed disabled:text-faint"
              >
                <ArrowLeftRight size={20} strokeWidth={2.8} aria-hidden="true" />
              </button>
              <PointButton
                letter="B"
                label="Client"
                placed={plan.b !== null}
                active={active === "b"}
                onClick={() => setActive("b")}
              />
            </div>

            {plan.manual && (
              <label className="flex items-center gap-3 rounded-[14px] border-2 border-line px-4 focus-within:border-sky">
                <span className="text-[15px] font-extrabold">Distance</span>
                <input
                  inputMode="decimal"
                  autoFocus
                  value={plan.manualKm}
                  onChange={(e) => update({ manualKm: e.target.value.replace(/[^\d.,]/g, "") })}
                  placeholder="6,2"
                  aria-describedby="distance-hint"
                  className="h-12 min-w-0 flex-1 bg-transparent text-right font-display text-[22px] font-semibold outline-hidden placeholder:text-faint"
                />
                <span className="text-[15px] font-extrabold text-muted-foreground">km</span>
              </label>
            )}

            <p
              id="distance-hint"
              aria-live="polite"
              className="px-1 text-[14px] leading-5 text-muted-foreground"
            >
              {hint}
              {!plan.manual && distance !== null && (
                <span className="font-black text-ink"> {formatKm(distance)}.</span>
              )}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
              <LinkButton onClick={() => update({ manual: !plan.manual })}>
                {plan.manual ? "Utiliser la carte" : "Saisir la distance à la main"}
              </LinkButton>
              {!plan.manual && (plan.a || plan.b) && (
                <LinkButton
                  onClick={() => {
                    update({ a: null, b: null });
                    setActive("a");
                  }}
                >
                  Effacer les points
                </LinkButton>
              )}
            </div>
          </div>
        </section>

        {check && check !== "ok" && (
          <div
            role={check === "outside_training" ? "status" : "alert"}
            className={cn(
              "flex items-start gap-3 rounded-[18px] border-2 p-4 lg:col-start-2",
              check === "outside_training"
                ? "border-sun-d bg-sun-soft text-sun-ink"
                : "border-coral bg-coral-soft text-coral-ink",
            )}
          >
            <TriangleAlert className="mt-0.5 shrink-0" strokeWidth={2.6} aria-hidden="true" />
            <p className="text-[14px] leading-5 font-extrabold">
              {check === "too_short"
                ? "C'est trop court : il faut au moins 50 m entre le restaurant et le client."
                : check === "too_long"
                  ? "C'est trop loin : le modèle accepte 50 km au maximum."
                  : "Le modèle a appris sur des trajets de 1,5 à 21 km. Ici, l'estimation sera moins fiable."}
            </p>
          </div>
        )}

        <section className="lg:col-start-2">
          <h2 className="mb-3 text-[20px] font-black">Conditions</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            <ConditionTile
              label="Météo"
              value={WEATHER_LABELS[plan.weather]}
              tone="bg-sun-soft text-sun-d"
              icon={<Sun strokeWidth={2.6} fill="currentColor" aria-hidden="true" />}
              onClick={() => setPicker("weather")}
            />
            <ConditionTile
              label="Trafic"
              value={TRAFFIC_LABELS[plan.traffic]}
              tone="bg-coral-soft text-coral"
              icon={<TrafficIcon />}
              onClick={() => setPicker("traffic")}
            />
            <ConditionTile
              label="Véhicule"
              value={VEHICLE_LABELS[plan.vehicle]}
              tone="bg-sky-soft text-sky"
              icon={<ScooterIcon />}
              onClick={() => setPicker("vehicle")}
            />
            <ConditionTile
              label="Heure"
              value={plan.time ?? "Maintenant"}
              tone="bg-green-soft text-green"
              icon={<Clock strokeWidth={2.6} aria-hidden="true" />}
              onClick={() => setPicker("time")}
            />
          </div>
        </section>

        <section className="chunk lg:col-start-2">
          <button
            type="button"
            aria-expanded={detailsOpen}
            aria-controls="courier-details"
            onClick={() => setDetailsOpen((o) => !o)}
            className="focus-ring flex h-[60px] w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] px-4 text-left text-[16px] font-extrabold"
          >
            <span className="min-w-0 flex-1">Détails du livreur (optionnel)</span>
            {isCourierCustom(plan.courier) && (
              <span className="rounded-full bg-sky-soft px-2.5 py-1 text-[12px] font-black text-sky-ink">
                Modifié
              </span>
            )}
            <ChevronDown
              size={20}
              strokeWidth={3}
              aria-hidden="true"
              className={cn(
                "shrink-0 text-muted-foreground transition-transform",
                detailsOpen && "rotate-180",
              )}
            />
          </button>
          {detailsOpen && (
            <CourierPanel courier={plan.courier} onChange={(courier) => update({ courier })} />
          )}
        </section>

        <div className="fixed inset-x-0 bottom-0 z-30 bg-linear-to-t from-background from-80% to-transparent px-4 pt-8 pb-[100px] lg:static lg:col-start-2 lg:bg-none lg:p-0">
          <div className="mx-auto max-w-[608px] lg:max-w-none">
            <ChunkButton
              disabled={!canEstimate}
              onClick={estimate}
              aria-describedby={canEstimate ? undefined : "estimate-hint"}
            >
              Estimer le temps
            </ChunkButton>
            {!canEstimate && (
              <p id="estimate-hint" className="sr-only">
                Indique d'abord le trajet : place A et B sur la carte ou saisis la distance.
              </p>
            )}
          </div>
        </div>
      </div>

      <Sheet
        open={picker === "weather"}
        onOpenChange={(o) => !o && setPicker(null)}
        title="Quelle météo ?"
      >
        <OptionList
          label="Météo"
          value={plan.weather}
          onChange={(weather) => {
            update({ weather });
            setPicker(null);
          }}
          options={WEATHERS.map((w) => ({
            value: w,
            label: WEATHER_LABELS[w],
            icon: WEATHER_ICONS[w],
          }))}
        />
      </Sheet>
      <Sheet
        open={picker === "traffic"}
        onOpenChange={(o) => !o && setPicker(null)}
        title="Comment ça roule ?"
      >
        <OptionList
          label="Trafic"
          value={plan.traffic}
          onChange={(traffic) => {
            update({ traffic });
            setPicker(null);
          }}
          options={TRAFFICS.map((t) => ({
            value: t,
            label: TRAFFIC_LABELS[t],
            icon: TRAFFIC_ICONS[t],
          }))}
        />
      </Sheet>
      <Sheet
        open={picker === "vehicle"}
        onOpenChange={(o) => !o && setPicker(null)}
        title="Quel véhicule ?"
      >
        <OptionList
          label="Véhicule"
          value={plan.vehicle}
          onChange={(vehicle) => {
            update({ vehicle });
            setPicker(null);
          }}
          options={VEHICLES.map((v) => ({
            value: v,
            label: VEHICLE_LABELS[v],
            icon: VEHICLE_ICONS[v],
          }))}
        />
      </Sheet>
      <Sheet
        open={picker === "time"}
        onOpenChange={(o) => !o && setPicker(null)}
        title="Départ à quelle heure ?"
        description="Heure du Maroc. L'heure d'arrivée est calculée à partir du départ."
      >
        <TimePicker
          key={picker === "time" ? "open" : "closed"}
          time={plan.time}
          onDone={(time) => {
            update({ time });
            setPicker(null);
          }}
        />
      </Sheet>
    </main>
  );
}

function CityMenu({ city, onChange }: { city: CityName; onChange: (city: CityName) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Ville : ${city}. Changer de ville`}
        className="chunk focus-ring flex h-11 cursor-pointer items-center gap-1 !border-b-4 px-3 text-[14px] font-extrabold"
      >
        {city} <span className="text-sky" aria-hidden="true">▾</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="z-[600] min-w-[180px] rounded-[16px] border-2 border-b-4 border-line p-1.5 shadow-none"
      >
        <DropdownMenuRadioGroup
          value={city}
          onValueChange={(v) => {
            if (isOneOf(CITIES, v)) onChange(v);
          }}
        >
          {CITIES.map((c) => (
            <DropdownMenuRadioItem
              key={c}
              value={c}
              className="h-11 cursor-pointer rounded-[10px] text-[15px] font-extrabold"
            >
              {c}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PointButton({
  letter,
  label,
  placed,
  active,
  onClick,
}: {
  letter: "A" | "B";
  label: string;
  placed: boolean;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${label} (${letter}) : ${placed ? "placé" : "à placer"}. Choisir ce point pour le placer sur la carte`}
      onClick={onClick}
      className={cn(
        "focus-ring flex h-12 min-w-0 cursor-pointer items-center gap-2 rounded-[14px] border-2 border-b-4 px-2 text-left",
        active ? "border-sky bg-sky-soft" : "border-line bg-card hover:bg-grey-soft",
      )}
    >
      <span
        className={cn(
          "relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-black",
          placed
            ? cn("text-primary-foreground", letter === "A" ? "bg-green" : "bg-sky")
            : "border-2 border-dashed border-faint text-muted-foreground",
        )}
      >
        {letter}
        {placed && (
          <span className="absolute -right-1.5 -bottom-1 grid h-4 w-4 place-items-center rounded-full bg-card text-green-ink">
            <Check size={12} strokeWidth={4} aria-hidden="true" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 text-[14px] font-extrabold">{label}</span>
    </button>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring min-h-11 cursor-pointer rounded-[8px] text-[14px] font-black text-sky-ink underline-offset-4 hover:underline"
    >
      {children}
    </button>
  );
}

function ConditionTile({
  label,
  value,
  tone,
  icon,
  onClick,
}: {
  label: string;
  value: string;
  tone: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} : ${value}. Modifier`}
      className="chunk focus-ring min-w-0 cursor-pointer p-4 text-left transition-transform hover:bg-grey-soft active:translate-y-[2px]"
    >
      <span className={cn("mb-3 grid h-11 w-11 place-items-center rounded-[12px]", tone)}>
        {icon}
      </span>
      <span className="block text-[13px] font-extrabold text-muted-foreground">{label}</span>
      <span className="block text-[19px] leading-6 font-black break-words">{value}</span>
    </button>
  );
}

function TimePicker({
  time,
  onDone,
}: {
  time: string | null;
  onDone: (time: string | null) => void;
}) {
  const initial = useMemo(() => time ?? nowInCasablanca(), [time]);
  const [value, setValue] = useState(initial);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-extrabold text-muted-foreground">Heure de départ</span>
        <input
          type="time"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-16 rounded-[16px] border-2 border-b-[5px] border-line bg-card px-4 text-center font-display text-[30px] font-semibold focus:border-sky focus:outline-hidden"
        />
      </label>
      <ChunkButton disabled={!isTime(value)} onClick={() => onDone(isTime(value) ? value : null)}>
        Valider
      </ChunkButton>
      <ChunkButton tone="white" onClick={() => onDone(null)}>
        Partir maintenant
      </ChunkButton>
    </div>
  );
}

function CourierPanel({
  courier,
  onChange,
}: {
  courier: CourierDetails;
  onChange: (courier: CourierDetails) => void;
}) {
  const set = (patch: Partial<CourierDetails>) => onChange({ ...courier, ...patch });
  return (
    <div id="courier-details" className="flex flex-col gap-5 border-t-2 border-line p-4">
      <p className="text-[14px] leading-5 text-muted-foreground">
        Pas besoin d'y toucher : ces valeurs décrivent un livreur type. Ajuste-les si tu connais le
        tien.
      </p>
      <Field label="Âge du livreur" value={`${courier.age} ans`}>
        <Slider
          aria-label="Âge du livreur"
          min={API_LIMITS.age.min}
          max={API_LIMITS.age.max}
          step={1}
          value={[courier.age]}
          onValueChange={([v]) => v !== undefined && set({ age: v })}
        />
      </Field>
      <Field
        label="Note du livreur"
        value={`${courier.ratings.toLocaleString("fr-FR", { minimumFractionDigits: 1 })} / 5`}
      >
        <Slider
          aria-label="Note du livreur"
          min={API_LIMITS.ratings.min}
          max={API_LIMITS.ratings.max}
          step={0.1}
          value={[courier.ratings]}
          onValueChange={([v]) => v !== undefined && set({ ratings: Math.round(v * 10) / 10 })}
        />
      </Field>
      <Steps
        label="État du véhicule"
        help="Sur l'échelle du jeu de données, de 0 à 3."
        value={courier.vehicleCondition}
        onChange={(vehicleCondition) => set({ vehicleCondition })}
      />
      <Steps
        label="Autres livraisons en cours"
        help="Commandes que le livreur transporte déjà."
        value={courier.multipleDeliveries}
        onChange={(multipleDeliveries) => set({ multipleDeliveries })}
      />
      <label className="flex min-h-11 items-center justify-between gap-4">
        <span>
          <span className="block text-[15px] font-extrabold">Jour de fête</span>
          <span className="block text-[13px] text-muted-foreground">
            Festival ou grand événement en ville.
          </span>
        </span>
        <Switch checked={courier.festival} onCheckedChange={(festival) => set({ festival })} />
      </label>
      {isCourierCustom(courier) && (
        <LinkButton onClick={() => onChange(DEFAULT_COURIER)}>
          Rétablir les valeurs par défaut
        </LinkButton>
      )}
    </div>
  );
}

function Field({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-extrabold">{label}</span>
        <span className="font-display text-[18px] font-semibold">{value}</span>
      </div>
      {children}
    </div>
  );
}

function Steps({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <p className="text-[15px] font-extrabold">{label}</p>
      <p className="mb-2 text-[13px] text-muted-foreground">{help}</p>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            onClick={() => onChange(n)}
            className={cn(
              "focus-ring h-12 cursor-pointer rounded-[14px] border-2 border-b-4 font-display text-[18px] font-semibold",
              n === value
                ? "border-sky bg-sky-soft text-sky-ink"
                : "border-line bg-card hover:bg-grey-soft",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
