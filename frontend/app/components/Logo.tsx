"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * The Bhasha mark: an eclipse.
 *
 * A black disc slides across a glowing blue orb and leaves one crescent of
 * light — the voice stage's art (a dark core pushing the blue aside) reduced to
 * a single shape. Two circles and a gradient, no text, so it survives at 16px
 * in a browser tab and scales cleanly to a splash screen.
 *
 * `animated` (or hovering a `.group` around it) sets the shadow orbiting, so the
 * crescent travels round the rim like a voice moving through the light.
 *
 * `app/icon.svg` and the generated favicons are this same drawing.
 */
export function LogoMark({
  className,
  animated = false,
  title,
}: {
  className?: string;
  animated?: boolean;
  /** Accessible name; omit when the mark sits next to the word "Bhasha". */
  title?: string;
}) {
  // Ids must be unique per instance or two marks on a page share one gradient.
  const id = useId().replace(/:/g, "");
  const light = `light-${id}`;
  const clip = `clip-${id}`;

  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <radialGradient id={light} cx="0.78" cy="0.2" r="0.95">
          <stop offset="0" stopColor="#c9f3ff" />
          <stop offset="0.22" stopColor="#5fb6ff" />
          <stop offset="0.55" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#3a1fb8" />
        </radialGradient>
        <clipPath id={clip}>
          <circle cx="24" cy="24" r="20" />
        </clipPath>
      </defs>

      {/* The light. */}
      <circle cx="24" cy="24" r="20" fill={`url(#${light})`} />

      {/* The shadow, clipped to the orb so the silhouette stays a clean circle. */}
      <g clipPath={`url(#${clip})`}>
        <g className={cn("logo-orbit", animated && "logo-orbit-live")}>
          <circle cx="19.4" cy="28.6" r="17.6" fill="#04060d" />
        </g>
      </g>

      {/* A hairline rim, so the dark side still has an edge on a dark page. */}
      <circle
        cx="24"
        cy="24"
        r="19.6"
        fill="none"
        stroke="white"
        strokeOpacity="0.12"
        strokeWidth="0.8"
      />
    </svg>
  );
}

/** Mark + wordmark. */
export default function Logo({
  className,
  animated,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <LogoMark
        animated={animated}
        className="size-8 drop-shadow-[0_0_12px_rgba(64,130,255,0.55)]"
      />
      <span className="text-[0.95rem] font-semibold tracking-[0.34em] text-ink uppercase">
        Bhasha
      </span>
    </span>
  );
}
