"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

export type AuraState = "idle" | "connecting" | "listening" | "thinking" | "speaking";

interface VoiceAuraProps {
  state: AuraState;
  /** Live loudness of the caller's mic, 0–1 (see `useAudioLevel`). */
  userLevel?: React.RefObject<number>;
  /** Live loudness of the agent's voice, 0–1. */
  botLevel?: React.RefObject<number>;
  className?: string;
}

/**
 * The voice stage's background: blue light that is pushed apart by sound.
 *
 * Pure CSS art. A handful of soft radial-gradient blobs orbit a point near the
 * bottom of the screen, and a black "core" sits on top of them. Loudness drives
 * two things at once: the core swells and the blobs are *repelled* outward, so
 * a voice tears a dark hole through the glow and the colour sprays to the
 * edges. Silence lets everything drift back together.
 *
 * Driven by a requestAnimationFrame loop that writes `transform` and `opacity`
 * straight onto the elements. React renders this once; the loudness lives in
 * refs (see `useAudioLevel`) and never causes a re-render. Every animated
 * property is compositor-only, and there is no `filter: blur` (the gradients
 * are already soft), so it stays cheap on a low-end phone mid-call.
 */

interface Blob {
  /** CSS colour of the blob's centre. */
  color: string;
  /** Diameter, in vmax. */
  size: number;
  /** Starting angle around the centre, radians. */
  angle: number;
  /** Resting distance from the centre, in vmax. */
  orbit: number;
  /** Radians per second of drift. Sign is direction. */
  spin: number;
  /** How hard loudness throws this blob outward. */
  push: number;
}

const BLOBS: Blob[] = [
  { color: "oklch(0.55 0.22 262 / 0.85)", size: 62, angle: 0.0, orbit: 9, spin: 0.11, push: 1.0 },
  { color: "oklch(0.62 0.19 240 / 0.75)", size: 48, angle: 1.4, orbit: 12, spin: -0.15, push: 1.35 },
  { color: "oklch(0.42 0.2 270 / 0.9)", size: 70, angle: 2.7, orbit: 7, spin: 0.08, push: 0.8 },
  { color: "oklch(0.78 0.13 222 / 0.6)", size: 34, angle: 3.9, orbit: 14, spin: -0.21, push: 1.6 },
  { color: "oklch(0.5 0.21 255 / 0.8)", size: 54, angle: 5.1, orbit: 10, spin: 0.17, push: 1.15 },
  { color: "oklch(0.7 0.16 232 / 0.55)", size: 28, angle: 0.8, orbit: 16, spin: 0.26, push: 1.8 },
];

/** How fast the displayed energy chases the measured one. Rise fast, fall slow,
 *  so the art answers a syllable at once but does not flicker between them. */
const ATTACK = 0.35;
const RELEASE = 0.06;

export default function VoiceAura({ state, userLevel, botLevel, className }: VoiceAuraProps) {
  const blobRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coreRef = useRef<HTMLDivElement>(null);
  const horizonRef = useRef<HTMLDivElement>(null);
  // The loop reads the latest props through a ref, so a state change never
  // restarts it (which would make the blobs jump back to their start angles).
  const live = useRef({ state, userLevel, botLevel });
  useEffect(() => {
    live.current = { state, userLevel, botLevel };
  }, [state, userLevel, botLevel]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let energy = 0;
    let swirl = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { state: s, userLevel: u, botLevel: b } = live.current;

      // Whose voice moves the art: the caller's while they hold the floor,
      // the agent's while it talks, and a slow breath otherwise.
      const breath = 0.06 + 0.04 * Math.sin(now / 1400);
      const target =
        s === "speaking"
          ? Math.max(breath, (b?.current ?? 0) * 1.1)
          : s === "listening"
            ? Math.max(breath, u?.current ?? 0)
            : s === "thinking"
              ? 0.22 + 0.08 * Math.sin(now / 260)
              : s === "connecting"
                ? 0.12 + 0.1 * Math.sin(now / 380)
                : breath;
      energy += (target - energy) * (target > energy ? ATTACK : RELEASE);

      // Thinking spins the field up; everything else drifts.
      swirl += dt * (s === "thinking" ? 1.6 : s === "connecting" ? 0.9 : 0.25);

      BLOBS.forEach((blob, i) => {
        const el = blobRefs.current[i];
        if (!el) return;
        const angle = blob.angle + swirl * blob.spin * 4;
        // Repulsion: the orbit stretches with energy, each blob by its own
        // amount, so they scatter rather than scale as one disc.
        const r = blob.orbit * (1 + energy * 2.4 * blob.push);
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r * 0.55; // flattened — a horizon, not a ring
        const scale = 0.85 + energy * 0.55;
        el.style.transform = `translate(-50%, -50%) translate(${x}vmax, ${y}vmax) scale(${scale})`;
        el.style.opacity = String(Math.min(1, 0.5 + energy * 0.9));
      });

      if (coreRef.current) {
        // The black core opens with the voice and pushes the light aside.
        const coreScale = 0.35 + energy * 1.15;
        coreRef.current.style.transform = `translate(-50%, -50%) scale(${coreScale})`;
        coreRef.current.style.opacity = String(Math.min(1, 0.55 + energy));
      }

      if (horizonRef.current) {
        horizonRef.current.style.transform = `scaleY(${0.7 + energy * 0.9})`;
        horizonRef.current.style.opacity = String(Math.min(1, 0.45 + energy * 0.8));
      }

      if (!reduce) raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-canvas", className)}
    >
      {/* The field of blobs, centred low on the screen. */}
      <div className="absolute top-[72%] left-1/2 size-0">
        {BLOBS.map((blob, i) => (
          <div
            key={i}
            ref={(el) => {
              blobRefs.current[i] = el;
            }}
            className="absolute top-0 left-0 rounded-full mix-blend-screen will-change-transform"
            style={{
              width: `${blob.size}vmax`,
              height: `${blob.size}vmax`,
              background: `radial-gradient(circle at 50% 50%, ${blob.color} 0%, transparent 68%)`,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}

        {/* The black core: the silhouette the colour is pushed away from. */}
        <div
          ref={coreRef}
          className="absolute top-0 left-0 size-[46vmax] rounded-full will-change-transform"
          style={{
            background:
              "radial-gradient(circle, oklch(0.07 0.02 262) 0%, oklch(0.07 0.02 262 / 0.92) 32%, transparent 70%)",
            transform: "translate(-50%, -50%) scale(0.35)",
          }}
        />
      </div>

      {/* A thin blue horizon along the bottom edge that swells with the voice,
          so the stage reads as alive even when the blobs are off to the side. */}
      <div
        ref={horizonRef}
        className="absolute inset-x-0 bottom-0 h-[38vh] origin-bottom will-change-transform"
        style={{
          background:
            "radial-gradient(70% 100% at 50% 100%, oklch(0.6 0.2 255 / 0.55) 0%, oklch(0.45 0.2 265 / 0.25) 40%, transparent 75%)",
        }}
      />

      {/* Silhouette vignette: black at the top and the corners, so text on the
          upper half always sits on near-black. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 85% at 50% 100%, transparent 35%, oklch(0.13 0.02 262 / 0.85) 75%, oklch(0.13 0.02 262) 100%)",
        }}
      />
      {/* Grain-free dither: a faint top wash keeps the gradient from banding. */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-canvas to-transparent" />
    </div>
  );
}
