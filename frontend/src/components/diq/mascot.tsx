import { cn } from "@/lib/utils";

type Mood = "ride" | "cheer" | "oops";

/** Adult delivery rider, with a helmet, riding jacket and a commuter motorcycle. */
export function Mascot({
  mood = "ride",
  onSun = false,
  className,
}: {
  mood?: Mood;
  /** Keep the delivery box distinct on a yellow background. */
  onSun?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 140"
      className={cn("h-auto w-28 shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="91" cy="132" rx="75" ry="5" fill="var(--ink)" opacity="0.1" />

      {/* Two full-size wheels and their hubs give the bike a clear silhouette. */}
      <g stroke="var(--ink)" strokeWidth="7" fill="var(--line)">
        <circle cx="37" cy="108" r="21" />
        <circle cx="143" cy="108" r="21" />
      </g>
      <g stroke="var(--muted-foreground)" strokeWidth="2.5" fill="none">
        <path d="M37 94v28m-14-14h28m92-14v28m-14-14h28" />
      </g>
      <g fill="var(--ink)">
        <circle cx="37" cy="108" r="5" />
        <circle cx="143" cy="108" r="5" />
      </g>

      {/* Swingarm, engine, tank, front fork and headlight. */}
      <g stroke="var(--ink)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37 108l35-29 30 6-18 23H37" strokeWidth="5" fill="none" />
        <path d="M74 88h22l5 12-12 10H72l-7-10z" strokeWidth="3" fill="var(--muted-foreground)" />
        <path d="M73 96h18m-16 6h15" strokeWidth="2" fill="none" />
        <path d="M128 72l15 36" strokeWidth="6" fill="none" />
        <path d="M132 74l15 30" stroke="var(--line)" strokeWidth="2.5" fill="none" />
        <path d="M111 61h13l7 15" strokeWidth="5" fill="none" />
        <path d="M128 72h9l3 9h-11z" strokeWidth="2.5" fill="var(--sun)" />
        <path d="M77 77c7-15 22-17 36-10l10 16-16 7-27-5z" strokeWidth="2.5" fill="var(--green)" />
        <path d="M89 73h15" stroke="var(--green-d)" strokeWidth="3" />
        <path d="M25 84q13-11 30-4" stroke="var(--green)" strokeWidth="7" fill="none" />
        <path d="M126 93q18-12 33 3" stroke="var(--green)" strokeWidth="5" fill="none" />
        <path d="M39 78h40" strokeWidth="8" />
        <path d="M47 115h40" strokeWidth="7" />
        <path d="M49 114h29" stroke="var(--line)" strokeWidth="3" />
      </g>

      {/* Insulated parcel box, mounted behind the rider. */}
      <rect x="14" y="48" width="35" height="28" rx="4" fill={onSun ? "#fff" : "var(--sun)"} />
      <path d="M14 56h35" stroke={onSun ? "var(--line)" : "var(--sun-d)"} strokeWidth="3" />
      <path d="M29 49v12h7V49" fill={onSun ? "var(--sun)" : "#fff"} />
      <path d="M19 76h31" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />

      {/* Bent legs, boots and a longer torso establish adult proportions. */}
      <path
        d="M70 72l24 13-8 22"
        stroke="var(--ink)"
        strokeWidth="12"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M85 105l13 5q3 5-2 5H81l-2-7z" fill="var(--ink)" />
      <path
        d="M76 75l19 10-5 16"
        stroke="var(--sky-ink)"
        strokeWidth="6"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M76 38q-10 3-13 15l-6 20q12 7 24 2l7-22-2-12z" fill="var(--sky)" />
      <path d="M64 64l-3 10q10 5 20 1l2-8z" fill="var(--sky-ink)" />
      <path d="M68 47l-4 12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <path
        d="M81 47l14 15 20 1"
        stroke="var(--sky)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M113 63h7" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />

      {/* Small profile, protective helmet and visor instead of a baby-like face. */}
      <path d="M79 31v10l8 3 2-11z" fill="var(--skin)" />
      <path d="M79 14q15-3 18 12l3 5-5 2-1 7h-9q-9-5-9-13z" fill="var(--skin)" />
      <path d="M75 32q-7-5-5-14Q72 5 84 6q13 0 15 14H82l-2 12z" fill="var(--green)" />
      <path d="M82 19h17l-3 9H84z" fill="var(--ink)" />
      <path d="M86 21h9" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path
        d="M76 30l8 7 7-1"
        stroke="var(--green-d)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />

      {mood === "cheer" && (
        <g fill="var(--sun)">
          <path d="M127 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
          <path d="M152 41l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        </g>
      )}
      {mood === "oops" && (
        <g>
          <circle cx="133" cy="24" r="14" fill="var(--sun)" />
          <path
            d="M129 20a4.5 4.5 0 1 1 6 4c-2 1-2 2-2 3"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="133" cy="32" r="1.8" fill="var(--ink)" />
        </g>
      )}
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-green shadow-[0_3px_0_var(--green-d)]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 12h11M10 6l6 6-6 6" />
        </svg>
      </span>
      <span className="text-[17px] font-black tracking-tight whitespace-nowrap text-green-ink sm:text-[19px]">
        Time2Deliver AI
      </span>
    </span>
  );
}
