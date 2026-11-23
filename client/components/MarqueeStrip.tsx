"use client";

import { cn } from "@/lib/utils";

type Props = {
  items: string[];
  size?: "sm" | "lg";
  reverse?: boolean;
  accent?: "brass" | "bone";
};

export function MarqueeStrip({
  items,
  size = "lg",
  reverse = false,
  accent = "bone",
}: Props) {
  const doubled = [...items, ...items, ...items, ...items];
  return (
    <div
      className={cn(
        "relative flex w-full overflow-hidden border-y border-[color:var(--color-ink-3)]",
        size === "lg" ? "py-8" : "py-3"
      )}
    >
      <div
        className={cn(
          "flex min-w-max shrink-0 items-center gap-10 pr-10 will-change-transform",
          reverse ? "animate-marquee-slow" : "animate-marquee"
        )}
        style={reverse ? { animationDirection: "reverse" } : undefined}
      >
        {doubled.map((t, i) => (
          <span
            key={i}
            className={cn(
              "flex items-center gap-10 font-[family-name:var(--font-display)] italic tracking-tight",
              size === "lg" ? "text-6xl md:text-8xl" : "text-[15px] uppercase tracking-[0.3em]",
              accent === "brass"
                ? "text-[color:var(--color-brass)]"
                : "text-[color:var(--color-bone)]"
            )}
          >
            {t}
            <Star />
          </span>
        ))}
      </div>
    </div>
  );
}

function Star() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className="shrink-0 text-[color:var(--color-brass)]"
    >
      <path
        d="M10 0L11.8 8.2L20 10L11.8 11.8L10 20L8.2 11.8L0 10L8.2 8.2L10 0Z"
        fill="currentColor"
      />
    </svg>
  );
}
