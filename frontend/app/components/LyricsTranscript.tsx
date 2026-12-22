"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ConversationMessage, ConversationMessagePart } from "@pipecat-ai/client-react";
import { cn } from "@/lib/cn";

/**
 * The conversation, shown the way a music app shows lyrics.
 *
 * Each sentence is a line. The line being said right now is large and bright,
 * lines already said fade and drift upward, and lines still to come wait dimmed
 * below. While the agent talks, its current line fills in word by word: the
 * SDK splits every reply into `spoken` (already out of the speaker) and
 * `unspoken` (generated, not yet heard), so the highlight follows the voice
 * rather than the model.
 *
 * Auto-scroll keeps the current line a little above the middle. If the caller
 * scrolls back to reread something, auto-scroll steps aside for a few seconds
 * instead of yanking them back mid-sentence.
 */

type LineState = "past" | "active" | "future";

interface Line {
  key: string;
  role: "user" | "assistant";
  /** Already spoken (agent) or simply the text (caller). */
  said: string;
  /** Agent text generated but not yet spoken. */
  pending: string;
  /** The caller's line is still being transcribed. */
  interim: boolean;
}

interface LyricsTranscriptProps {
  messages: ConversationMessage[];
  /** Shown as dim lines when nobody has said anything yet. */
  placeholder?: string[];
  className?: string;
}

const PAUSE_AUTOSCROLL_MS = 4000;

/** Wall-clock milliseconds, for the auto-scroll pause. Only called from effects
 *  and event handlers. */
const now = () => performance.now();

/** Sentence-sized pieces, keeping their punctuation. `।` is the Devanagari full stop. */
function sentences(text: string): string[] {
  const parts = text.match(/[^.!?।]+[.!?।]+["')\]]*\s*|[^.!?।]+$/g);
  return (parts ?? [text]).map((p) => p.trim()).filter(Boolean);
}

function plainText(part: ConversationMessagePart): string {
  return typeof part.text === "string" ? part.text : "";
}

function toLines(messages: ConversationMessage[]): Line[] {
  const lines: Line[] = [];
  messages.forEach((message, m) => {
    if (message.role === "user") {
      const text = message.parts.map(plainText).join(" ").trim();
      sentences(text).forEach((sentence, s) =>
        lines.push({
          key: `${message.createdAt}-${m}-u${s}`,
          role: "user",
          said: sentence,
          pending: "",
          interim: message.final === false,
        }),
      );
    } else if (message.role === "assistant") {
      message.parts.forEach((part, p) => {
        const text = part.text;
        let said = "";
        let pending = "";
        if (text && typeof text === "object" && "spoken" in text) {
          const both = text as { spoken: string; unspoken: string };
          said = both.spoken;
          pending = both.unspoken;
        } else if (typeof text === "string") {
          said = text;
        }
        if (!(said + pending).trim()) return;
        lines.push({
          key: `${message.createdAt}-${m}-a${p}`,
          role: "assistant",
          said,
          pending,
          interim: false,
        });
      });
    }
    // `function_call` rows are skipped: "search_schemes(...)" is not a lyric.
  });
  return lines;
}

/** The newest line that has started being said; everything after it is future. */
function activeIndex(lines: Line[]): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.role === "user" || line.said.trim()) return i;
  }
  return lines.length - 1;
}

export default function LyricsTranscript({ messages, placeholder, className }: LyricsTranscriptProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Map<string, HTMLParagraphElement>>(new Map());
  const userScrolledAt = useRef(0);
  const lastTarget = useRef(-1);

  const lines = toLines(messages);
  const active = activeIndex(lines);
  const activeKey = lines[active]?.key;
  // Re-centre when the active line changes *or* grows (a long line wraps).
  const activeLength = lines[active] ? lines[active].said.length : 0;

  useLayoutEffect(() => {
    const container = containerRef.current;
    const el = activeKey ? lineRefs.current.get(activeKey) : undefined;
    if (!container || !el) return;
    if (now() - userScrolledAt.current < PAUSE_AUTOSCROLL_MS) return;
    const top = Math.max(0, el.offsetTop - container.clientHeight * 0.38 + el.clientHeight / 2);
    // Only when the target really moved. Every spoken word re-runs this effect,
    // and restarting a smooth scroll that often makes it crawl behind the voice.
    if (Math.abs(top - lastTarget.current) < 2) return;
    lastTarget.current = top;
    container.scrollTo({ top, behavior: "smooth" });
  }, [activeKey, activeLength, lines.length]);

  // Wheel and touch are the caller; `scroll` alone would also fire for ours.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const mark = () => {
      userScrolledAt.current = now();
      lastTarget.current = -1; // re-centre on the next line once the pause ends
    };
    container.addEventListener("wheel", mark, { passive: true });
    container.addEventListener("touchmove", mark, { passive: true });
    return () => {
      container.removeEventListener("wheel", mark);
      container.removeEventListener("touchmove", mark);
    };
  }, []);

  const showPlaceholder = lines.length === 0 && placeholder?.length;

  return (
    <div
      ref={containerRef}
      // A live region would read every word twice as it fills in; the status
      // line on the page announces turns, and this stays browsable.
      aria-label="Conversation"
      className={cn(
        "lyrics-mask scroll-hidden relative overflow-y-auto overscroll-contain",
        className,
      )}
    >
      {/* Padding top and bottom so the first and last lines can reach the
          centre of the viewport. */}
      <div className="px-6 pt-[38vh] pb-[62vh] sm:px-10">
        {showPlaceholder
          ? placeholder!.map((text, i) => (
              <p
                key={text}
                className={cn(
                  "lyric-line mb-5 text-ink-subtle/70",
                  i === 0 && "text-ink-muted",
                )}
              >
                {text}
              </p>
            ))
          : lines.map((line, i) => {
              const state: LineState = i < active ? "past" : i === active ? "active" : "future";
              return (
                <p
                  key={line.key}
                  ref={(el) => {
                    if (el) lineRefs.current.set(line.key, el);
                    else lineRefs.current.delete(line.key);
                  }}
                  data-state={state}
                  className={cn(
                    "lyric-line mb-5 origin-left",
                    line.role === "user" ? "text-accent" : "text-ink",
                    state === "active" && "lyric-active",
                    state === "past" && "lyric-past",
                    state === "future" && "lyric-future",
                    line.interim && "lyric-interim",
                  )}
                >
                  {line.role === "user" && (
                    <span className="mb-1 block text-[0.75rem] font-semibold tracking-[0.12em] text-accent/70 uppercase">
                      You
                    </span>
                  )}
                  <span>{line.said}</span>
                  {line.pending && <span className="lyric-pending">{line.pending}</span>}
                </p>
              );
            })}
      </div>
    </div>
  );
}
