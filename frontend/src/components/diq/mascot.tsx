import { cn } from "@/lib/utils";

type Mood = "ride" | "cheer" | "oops";

/** The Time2Deliver AI courier on a scooter: flat, cheerful, decorative. */
export function Mascot({
  mood = "ride",
  onSun = false,
  className,
}: {
  mood?: Mood;
  /** Drawn on the yellow card: the box turns white so it stays visible. */
  onSun?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 168 132"
      className={cn("h-auto w-28 shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="84" cy="124" rx="64" ry="6" fill="var(--ink)" opacity="0.12" />
      {mood === "cheer" && (
        <g stroke="var(--line)" strokeWidth="5" strokeLinecap="round">
          <path d="M2 78h14M6 94h10M0 62h8" />
        </g>
      )}
      {/* wheels */}
      <circle cx="44" cy="104" r="17" fill="var(--ink)" />
      <circle cx="44" cy="104" r="7" fill="#fff" />
      <circle cx="128" cy="104" r="17" fill="var(--ink)" />
      <circle cx="128" cy="104" r="7" fill="#fff" />
      {/* scooter body */}
      <path d="M34 94q9-27 43-24h34l24 24z" fill="var(--green)" />
      <path d="M34 94h101l-6-6H37z" fill="var(--green-d)" />
      {/* delivery box */}
      <rect x="17" y="57" width="38" height="32" rx="7" fill={onSun ? "#fff" : "var(--sun)"} />
      <rect
        x="17"
        y="57"
        width="38"
        height="10"
        rx="5"
        fill={onSun ? "var(--line)" : "var(--sun-d)"}
      />
      {/* handlebar */}
      <path
        d="M116 70l12-30h9"
        stroke="var(--ink)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* courier */}
      <path d="M70 71l8-27h21l6 27z" fill="var(--sky)" />
      {mood === "cheer" ? (
        <path d="M97 52l14-22" stroke="var(--sky)" strokeWidth="8" strokeLinecap="round" />
      ) : (
        <path d="M98 51l22 6" stroke="var(--sky)" strokeWidth="8" strokeLinecap="round" />
      )}
      {mood === "cheer" && <circle cx="112" cy="28" r="5.5" fill="var(--skin)" />}
      <circle cx="90" cy="29" r="16" fill="var(--skin)" />
      <path d="M72.500 27a17.500 17.500 0 0 1 35 0z" fill="var(--green)" />
      <rect x="69" y="24" width="42" height="6" rx="3" fill="var(--green-d)" />
      <circle cx="96" cy="33" r="2.3" fill="var(--ink)" />
      {mood === "oops" ? (
        <path
          d="M90 41q4-3 9 0"
          stroke="var(--ink)"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      ) : mood === "cheer" ? (
        <path d="M89 37q5 7 10 0z" fill="var(--ink)" />
      ) : (
        <path
          d="M90 38q4 3.500 9 0"
          stroke="var(--ink)"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {mood === "cheer" && (
        <g fill="var(--sun)">
          <path d="M136 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          <path d="M152 44l2 4.500 4.500 2-4.500 2-2 4.500-2-4.500-4.500-2 4.500-2z" />
          <path d="M58 12l2 4.500 4.500 2-4.500 2-2 4.500-2-4.500-4.500-2 4.500-2z" />
        </g>
      )}
      {mood === "oops" && (
        <g>
          <circle cx="138" cy="20" r="15" fill="var(--sun)" />
          <path
            d="M133 16a5 5 0 1 1 7 4.600c-1.600.800-2 1.700-2 3"
            stroke="var(--ink)"
            strokeWidth="3.200"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="138" cy="29" r="2" fill="var(--ink)" />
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
      <span className="text-[17px] font-black tracking-tight whitespace-nowrap text-green-ink sm:text-[19px]">Time2Deliver AI</span>
    </span>
  );
}
