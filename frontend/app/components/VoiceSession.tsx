"use client";

import { useCallback, useEffect, useState } from "react";
import { PipecatClient, RTVIEvent } from "@pipecat-ai/client-js";
import { SmallWebRTCTransport } from "@pipecat-ai/small-webrtc-transport";
import {
  PipecatClientAudio,
  PipecatClientProvider,
  usePipecatClient,
  usePipecatClientMediaTrack,
  usePipecatClientMicControl,
  usePipecatClientTransportState,
  usePipecatConversation,
  useRTVIClientEvent,
} from "@pipecat-ai/client-react";
import type { ConversationMessage } from "@pipecat-ai/client-react";
import { Loader2, Mic, MicOff, PhoneOff, Square, TriangleAlert } from "lucide-react";
import VoiceAura, { type AuraState } from "./VoiceAura";
import LyricsTranscript from "./LyricsTranscript";
import { useAudioLevel } from "./useAudioLevel";
import { getAccessToken } from "@/lib/api";
import { apiUrl } from "@/lib/config";
import { useSession } from "../providers";
import type { Language, ServerEvent, ShowSchemeCardEvent } from "@/lib/types";
import { cn } from "@/lib/cn";

interface VoiceSessionProps {
  /** Called for every card the agent pushes, so the page decides where it goes. */
  onCard: (event: ShowSchemeCardEvent) => void;
  /** The language the caller picked; the agent adapts to speech anyway, but this
   *  is what the card comes back translated into. */
  language: Language;
  /** Rendered between the lyrics and the controls (notices, "type instead"). */
  footer?: React.ReactNode;
}

/** RTVI client message the backend answers by cutting the agent off
 *  (`STOP_SPEAKING_MESSAGE` in backend/voice/pipeline.py). */
const STOP_SPEAKING = "stop_speaking";

/** Dim example lines on the stage before anyone has spoken. */
const PLACEHOLDER = [
  "Tap the mic and ask in your own words.",
  "“Scholarships for my daughter in class 11, Bihar”",
  "“मुझे किसानों के लिए योजनाएँ बताइए”",
  "“Pension for a widow in Maharashtra”",
];

/** STUN/TURN for this call. A failure falls back to public STUN only. */
async function fetchIceServers(): Promise<RTCIceServer[]> {
  try {
    const res = await fetch(apiUrl("/api/ice-servers"), { credentials: "include" });
    if (res.ok) {
      const body = (await res.json()) as { iceServers?: RTCIceServer[] };
      if (body.iceServers?.length) return body.iceServers;
    }
  } catch {
    // Network hiccup or an older backend without the endpoint.
  }
  return [{ urls: "stun:stun.l.google.com:19302" }];
}

/**
 * Builds the client for one call.
 *
 * **The `Request` object is the whole trick, and it is not stylistic.** The SDK's
 * `makeRequest` constructs its own `Request` with `mode: "cors"` and *no*
 * `credentials`, which drops the signed `bh_anon` cookie when the backend is on
 * another origin. Nothing errors: the server simply mints a *fresh* anonymous
 * identity for the offer, so every call gets a new allowance and the quota looks
 * like it does not work.
 *
 * When `endpoint` is already a `Request`, both the offer POST and the ICE PATCH
 * reuse it, so `credentials: "include"` and the bearer token survive. Headers
 * passed *alongside* a `Request` endpoint are ignored by the SDK.
 */
function buildClient(iceServers: RTCIceServer[]): PipecatClient {
  const token = getAccessToken();

  const transport = new SmallWebRTCTransport({
    // From GET /api/ice-servers. Includes TURN when the backend is configured
    // with it — required when the backend runs on Render, where UDP cannot
    // reach the server and the call's audio must relay.
    iceServers,
    webrtcRequestParams: {
      endpoint: new Request(apiUrl("/api/offer"), {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        // Replaced with the SDP by `negotiate()`. A `Request` must be given a
        // body at construction or the method/body pair is fixed as empty.
        body: "{}",
      }),
    },
  });

  return new PipecatClient({
    transport,
    enableMic: true,
    enableCam: false,
    enableScreenShare: false,
  });
}

export default function VoiceSession({ onCard, language, footer }: VoiceSessionProps) {
  const [client, setClient] = useState<PipecatClient | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useSession();

  const start = useCallback(async () => {
    setError(null);
    setStarting(true);
    try {
      const next = buildClient(await fetchIceServers());
      // A new call is a new conversation on the server too — one pipeline per
      // `POST /api/offer`. Keeping the previous client mounted until now is
      // what leaves the last call's lyrics on screen instead of blanking them
      // the moment someone taps again.
      setClient((previous) => {
        void previous?.disconnect().catch(() => {});
        return next;
      });
      await next.connect();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not start the call. Check your microphone permission and try again.",
      );
    } finally {
      setStarting(false);
      // A spoken turn spends from the same allowance a typed one does.
      void refresh();
    }
  }, [refresh]);

  // Hang up if the page goes away. Without this the server holds a pipeline —
  // and the Sarvam STT and TTS connections — until its idle timeout fires.
  useEffect(() => {
    if (!client) return;
    return () => {
      void client.disconnect().catch(() => {});
    };
  }, [client]);

  if (!client) {
    return (
      <Stage
        aura={<VoiceAura state={starting ? "connecting" : "idle"} />}
        messages={[]}
        status={starting ? "Connecting…" : "Tap the mic to start"}
        error={error}
        footer={footer}
        controls={
          <ControlButton
            label={starting ? "Connecting" : "Talk"}
            size="lg"
            tone="primary"
            busy={starting}
            onClick={start}
          >
            <Mic aria-hidden className="size-8" />
          </ControlButton>
        }
      />
    );
  }

  return (
    <PipecatClientProvider client={client}>
      <Live
        onCard={onCard}
        language={language}
        onRestart={start}
        starting={starting}
        error={error}
        footer={footer}
      />
      {/* Mounts the bot's audio element. Without it the call connects and the
          agent is inaudible. */}
      <PipecatClientAudio />
    </PipecatClientProvider>
  );
}

/* ── During and after a call ──────────────────────────────────────────────── */

type Phase = "listening" | "thinking" | "speaking";

function Live({
  onCard,
  language,
  onRestart,
  starting,
  error,
  footer,
}: {
  onCard: (event: ShowSchemeCardEvent) => void;
  language: Language;
  onRestart: () => void;
  starting: boolean;
  error: string | null;
  footer?: React.ReactNode;
}) {
  const client = usePipecatClient();
  const transportState = usePipecatClientTransportState();
  const localTrack = usePipecatClientMediaTrack("audio", "local");
  const botTrack = usePipecatClientMediaTrack("audio", "bot");
  const { isMicEnabled, enableMic } = usePipecatClientMicControl();
  const { messages } = usePipecatConversation();

  const [phase, setPhase] = useState<Phase>("listening");
  const [ended, setEnded] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  const userLevel = useAudioLevel(localTrack);
  const botLevel = useAudioLevel(botTrack);

  /* Turn-taking, straight from the VAD events the pipeline already emits. */
  useRTVIClientEvent(
    RTVIEvent.UserStartedSpeaking,
    useCallback(() => setPhase("listening"), []),
  );
  useRTVIClientEvent(
    RTVIEvent.UserStoppedSpeaking,
    useCallback(() => setPhase("thinking"), []),
  );
  useRTVIClientEvent(
    RTVIEvent.BotStartedSpeaking,
    useCallback(() => setPhase("speaking"), []),
  );
  useRTVIClientEvent(
    RTVIEvent.BotStoppedSpeaking,
    useCallback(() => setPhase("listening"), []),
  );

  /* Cards and the hang-up notice arrive as RTVI server messages over the same
     WebRTC connection as the audio, so this only ever sees its own session. */
  useRTVIClientEvent(
    RTVIEvent.ServerMessage,
    useCallback(
      (payload: unknown) => {
        // `data` is the event in practice, but the SDK's type says `{data}`, so
        // unwrap one optional level rather than depend on which is true.
        const raw = payload as { type?: string; data?: unknown };
        const event = (typeof raw?.type === "string" ? raw : raw?.data) as
          | ServerEvent
          | undefined;
        if (!event?.type) return;

        if (event.type === "show_scheme_card") {
          onCard({ ...event, language: event.language ?? language });
        } else if (event.type === "end_call") {
          // The pipeline speaks its goodbye first and then tears down, so this
          // is a notice, not a teardown to act on.
          setEnded(event.reason ?? "end_call");
        }
      },
      [onCard, language],
    ),
  );

  useRTVIClientEvent(
    RTVIEvent.Error,
    useCallback((payload: unknown) => {
      const message = (payload as { message?: string } | undefined)?.message;
      setLiveError(message || "The connection dropped. Try starting again.");
    }, []),
  );

  const connecting =
    transportState === "initializing" ||
    transportState === "initialized" ||
    transportState === "authenticating" ||
    transportState === "authenticated" ||
    transportState === "connecting";
  const live = transportState === "connected" || transportState === "ready";

  const auraState: AuraState = connecting
    ? "connecting"
    : !live
      ? "idle"
      : !isMicEnabled && phase === "listening"
        ? "idle"
        : phase;

  const status = connecting
    ? "Connecting… the first call can take a few seconds"
    : !live
      ? ended
        ? "Call ended"
        : "Not connected"
      : !isMicEnabled
        ? "Mic paused"
        : phase === "speaking"
          ? "Speaking"
          : phase === "thinking"
            ? "Thinking…"
            : "Listening";

  const stop = () => {
    try {
      client?.sendClientMessage(STOP_SPEAKING);
    } catch {
      // Not connected any more — nothing to stop.
    }
    setPhase("listening");
  };

  return (
    <Stage
      aura={<VoiceAura state={auraState} userLevel={userLevel} botLevel={botLevel} />}
      messages={messages}
      status={status}
      error={liveError ?? error}
      footer={footer}
      controls={
        live ? (
          <>
            <ControlButton
              label="Stop"
              tone="neutral"
              disabled={phase === "listening"}
              onClick={stop}
            >
              <Square aria-hidden className="size-5 fill-current" />
            </ControlButton>
            <ControlButton
              label={isMicEnabled ? "Mute" : "Unmute"}
              size="lg"
              tone={isMicEnabled ? "primary" : "muted"}
              pulsing={isMicEnabled && phase === "listening"}
              pressed={!isMicEnabled}
              onClick={() => enableMic(!isMicEnabled)}
            >
              {isMicEnabled ? (
                <Mic aria-hidden className="size-8" />
              ) : (
                <MicOff aria-hidden className="size-8" />
              )}
            </ControlButton>
            <ControlButton
              label="End"
              tone="danger"
              onClick={() => void client?.disconnect().catch(() => {})}
            >
              <PhoneOff aria-hidden className="size-5" />
            </ControlButton>
          </>
        ) : (
          <ControlButton
            label={connecting || starting ? "Connecting" : "Talk again"}
            size="lg"
            tone="primary"
            busy={connecting || starting}
            onClick={onRestart}
          >
            <Mic aria-hidden className="size-8" />
          </ControlButton>
        )
      }
    />
  );
}

/* ── Presentation ─────────────────────────────────────────────────────────── */

function Stage({
  aura,
  messages,
  status,
  error,
  controls,
  footer,
}: {
  aura: React.ReactNode;
  messages: ConversationMessage[];
  status: string;
  error: string | null;
  controls: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* The art fills the viewport behind everything, header included. */}
      <div className="fixed inset-0 z-0">{aura}</div>

      <div className="relative z-10 mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col">
        <LyricsTranscript
          messages={messages}
          placeholder={PLACEHOLDER}
          className="min-h-0 flex-1"
        />

        <div className="flex flex-col items-center gap-4 px-4 pt-2 pb-6">
          {/* Polite, not assertive: this changes several times a turn. */}
          <p
            aria-live="polite"
            className="text-[0.8125rem] font-semibold tracking-[0.14em] text-ink-muted uppercase"
          >
            {status}
          </p>

          {error && (
            <p
              role="alert"
              className="flex max-w-md items-start gap-2 rounded-2xl border border-danger/30 bg-danger-soft/80 px-4 py-3 text-[0.9375rem] text-danger backdrop-blur"
            >
              <TriangleAlert aria-hidden className="mt-0.5 size-[1.15rem] shrink-0" />
              {error}
            </p>
          )}

          <div className="flex items-end justify-center gap-6 sm:gap-8">{controls}</div>

          {footer}
        </div>
      </div>
    </div>
  );
}

type Tone = "primary" | "muted" | "neutral" | "danger";

const TONES: Record<Tone, string> = {
  primary:
    "bg-[radial-gradient(circle_at_35%_30%,oklch(0.78_0.14_240),oklch(0.55_0.2_262))] text-white shadow-[0_0_40px_-6px_oklch(0.6_0.2_255/0.8)]",
  muted: "bg-surface-3/80 text-ink-muted ring-1 ring-line-strong",
  neutral: "bg-white/8 text-ink ring-1 ring-white/15 hover:bg-white/14",
  danger: "bg-danger/15 text-danger ring-1 ring-danger/40 hover:bg-danger/25",
};

/** A round control with its label underneath, big enough for a thumb. */
function ControlButton({
  label,
  tone,
  size = "md",
  busy,
  pulsing,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tone: Tone;
  size?: "md" | "lg";
  busy?: boolean;
  pulsing?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled || busy}
        onClick={onClick}
        className={cn(
          "relative grid place-items-center rounded-full backdrop-blur-md transition-all duration-200",
          "active:scale-95 disabled:cursor-not-allowed disabled:opacity-35",
          size === "lg" ? "size-20" : "size-14",
          TONES[tone],
        )}
      >
        {pulsing && (
          <span
            aria-hidden
            className="absolute inset-0 animate-ping rounded-full bg-primary/30 [animation-duration:2.2s]"
          />
        )}
        {busy ? <Loader2 aria-hidden className="size-7 animate-spin" /> : children}
      </button>
      <span className="text-[0.8125rem] font-semibold text-ink-muted">{label}</span>
    </div>
  );
}
