"use client";

import { useState } from "react";
import Link from "next/link";
import { AudioLines, Keyboard } from "lucide-react";
import SchemeCard from "./components/SchemeCard";
import TextChat from "./components/TextChat";
import VoiceSession from "./components/VoiceSession";
import VoiceAura from "./components/VoiceAura";
import { useLanguage, useSession } from "./providers";
import type { ShowSchemeCardEvent } from "@/lib/types";

type Mode = "talk" | "type";

/**
 * The landing page *is* the assistant: a black stage, blue light that moves
 * with the voice, the conversation scrolling like lyrics, and three controls.
 *
 * Typing stays one tap away ("Type instead"). Voice-only would shut out anyone
 * in a noisy room, anyone sharing a room, and anyone who would rather not be
 * overheard asking about a poverty scheme.
 */
export default function Home() {
  const { language } = useLanguage();
  const { quota, ready } = useSession();
  const [mode, setMode] = useState<Mode>("talk");
  const [card, setCard] = useState<ShowSchemeCardEvent | null>(null);

  const exhausted = ready && quota && !quota.allowed;

  const notice = exhausted ? (
    <p className="max-w-md text-center text-[0.9375rem] leading-relaxed text-ink-muted">
      You have used today&apos;s free turns.{" "}
      <Link href="/login" className="font-semibold text-accent underline-offset-4 hover:underline">
        Sign in with your phone
      </Link>{" "}
      for a larger daily allowance.
    </p>
  ) : null;

  return (
    // Fills the screen under the sticky header (and above the phone nav bar).
    // `--header-h` / `--mobile-nav-h` are measured by SiteHeader (0 when the
    // phone nav bar is hidden on wider screens).
    <div className="relative h-[calc(100dvh-var(--header-h,65px)-var(--mobile-nav-h,0px))]">
      {mode === "talk" ? (
        <VoiceSession
          language={language}
          onCard={setCard}
          footer={
            <>
              {notice}
              <button
                type="button"
                onClick={() => setMode("type")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-semibold text-ink-subtle transition-colors hover:text-ink"
              >
                <Keyboard aria-hidden className="size-[1.1rem]" />
                Type instead
              </button>
            </>
          }
        />
      ) : (
        <div className="relative flex h-full flex-col">
          <div className="fixed inset-0 z-0">
            <VoiceAura state="idle" />
          </div>
          <div className="scroll-slim relative z-10 mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 py-6">
            {notice && <div className="mb-4 flex justify-center">{notice}</div>}
            <TextChat language={language} onCard={setCard} />
          </div>
          <div className="relative z-10 flex justify-center pb-5">
            <button
              type="button"
              onClick={() => setMode("talk")}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-semibold text-ink-subtle transition-colors hover:text-ink"
            >
              <AudioLines aria-hidden className="size-[1.1rem]" />
              Talk instead
            </button>
          </div>
        </div>
      )}

      {/* A scheme the agent shows slides in over the stage: a bottom sheet on a
          phone, a side panel on a wide screen. The call keeps going under it. */}
      {card && (
        <aside
          aria-label="Scheme details"
          // Phone: a sheet that stops above the call controls, so Stop and End
          // stay reachable. Wide screens: a panel on the right of the lyrics.
          className="fixed inset-x-3 bottom-[calc(var(--mobile-nav-h,0px)+12.5rem)] z-30 md:inset-x-auto md:top-[calc(var(--header-h,65px)+1rem)] md:right-6 md:bottom-auto md:w-[28rem]"
        >
          <SchemeCard
            scheme={card.scheme}
            language={card.language ?? language}
            onDismiss={() => setCard(null)}
            className="max-h-[calc(100dvh-var(--header-h,65px)-var(--mobile-nav-h,0px)-14rem)] md:max-h-[calc(100dvh-var(--header-h,65px)-2rem)]"
          />
        </aside>
      )}
    </div>
  );
}
