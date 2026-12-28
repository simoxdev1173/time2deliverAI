import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import {
  Bike,
  Cloud,
  CloudFog,
  CloudLightning,
  Motorbike,
  Sun,
  Tornado,
  Wind,
  Zap,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Traffic, Vehicle, Weather } from "@/lib/deliveryiq";

type Tone = "green" | "white" | "sky";
const TONES: Record<Tone, { className: string; edge: string }> = {
  green: { className: "bg-green text-primary-foreground", edge: "var(--green-d)" },
  sky: { className: "bg-sky text-primary-foreground", edge: "var(--sky-d)" },
  white: { className: "bg-card text-ink border-2 border-line", edge: "var(--line)" },
};

export const chunkButtonClass = (tone: Tone = "green", className?: string) =>
  cn(
    "press inline-flex h-[58px] w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] px-5 text-center text-[16px] leading-tight font-black tracking-wide uppercase select-none",
    "disabled:cursor-not-allowed disabled:bg-line disabled:text-muted-foreground disabled:shadow-none disabled:border-0",
    TONES[tone].className,
    className,
  );
export const chunkButtonStyle = (tone: Tone = "green") =>
  ({ "--edge": TONES[tone].edge }) as CSSProperties;

/** Chunky 3D button with a darker bottom edge that presses down. */
export function ChunkButton({
  tone = "green",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type={type}
      className={chunkButtonClass(tone, className)}
      style={chunkButtonStyle(tone)}
      {...props}
    />
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "top-auto bottom-0 left-0 max-h-[88dvh] w-full max-w-none translate-x-0 translate-y-0 gap-4 overflow-y-auto rounded-t-[24px] border-2 border-line p-5 pb-7 shadow-none",
          "data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-bottom-8",
          "sm:top-[50%] sm:bottom-auto sm:left-[50%] sm:max-w-[460px] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-[24px] sm:border-b-[5px] sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95",
        )}
      >
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-[22px] leading-7 font-black">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-[14px] font-bold text-muted-foreground">
              {description}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{title}</DialogDescription>
          )}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export type Option<T extends string> = { value: T; label: string; icon: ReactNode };

/** A list of big tappable choices; one is selected. */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={compact ? "flex flex-wrap gap-2" : "grid grid-cols-1 gap-2.5"}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "focus-ring flex cursor-pointer items-center gap-3 border-2 text-left font-extrabold transition-colors",
              compact
                ? "min-h-11 rounded-full border-b-4 px-3.5 text-[14px] [&_svg]:h-4 [&_svg]:w-4"
                : "min-h-[56px] rounded-[16px] border-b-[5px] px-4 text-[17px]",
              selected
                ? "border-sky bg-sky-soft text-sky-ink"
                : "border-line bg-card text-ink hover:bg-grey-soft",
            )}
          >
            <span className={cn("shrink-0", selected ? "text-sky-ink" : "text-muted-foreground")}>
              {o.icon}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function TrafficIcon({ level, className }: { level?: Traffic; className?: string }) {
  const lit = level === "Low" ? 2 : level === "Medium" ? 1 : level ? 0 : -1;
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="7" y="2" width="10" height="20" rx="4" />
      {[7, 12, 17].map((cy, i) => (
        <circle
          key={cy}
          cx="12"
          cy={cy}
          r="1.5"
          fill={lit === -1 ? (i < 2 ? "currentColor" : "none") : i === lit ? "currentColor" : "none"}
        />
      ))}
    </svg>
  );
}

export function ScooterIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="5.500" cy="17" r="3" />
      <circle cx="18.500" cy="17" r="3" />
      <path d="M8.500 17h7l-2-7h-4M15 6h3l1 4" />
    </svg>
  );
}

const ICON = { strokeWidth: 2.6, "aria-hidden": true } as const;

export const WEATHER_ICONS: Record<Weather, ReactNode> = {
  Sunny: <Sun {...ICON} />,
  Cloudy: <Cloud {...ICON} />,
  Windy: <Wind {...ICON} />,
  Fog: <CloudFog {...ICON} />,
  Stormy: <CloudLightning {...ICON} />,
  Sandstorms: <Tornado {...ICON} />,
};
export const TRAFFIC_ICONS: Record<Traffic, ReactNode> = {
  Low: <TrafficIcon level="Low" />,
  Medium: <TrafficIcon level="Medium" />,
  High: <TrafficIcon level="High" />,
  Jam: <TrafficIcon level="Jam" />,
};
export const VEHICLE_ICONS: Record<Vehicle, ReactNode> = {
  scooter: <ScooterIcon />,
  motorcycle: <Motorbike {...ICON} />,
  electric_scooter: <Zap {...ICON} />,
  bicycle: <Bike {...ICON} />,
};
