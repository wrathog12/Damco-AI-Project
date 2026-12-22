"use client";

import { useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  CalendarRange,
  Check,
  ExternalLink,
  FileText,
  ListChecks,
  Phone,
  Target,
  Users,
  X,
} from "lucide-react";
import { CARD_LANGUAGES } from "@/lib/types";
import type { Language, SchemeCardData, SchemeTranslation } from "@/lib/types";
import { cn } from "@/lib/cn";

interface SchemeCardProps {
  scheme: SchemeCardData;
  /** The language the tool was called with — the card opens in it. */
  language?: Language;
  onDismiss?: () => void;
  className?: string;
}

/** ₹1,20,000 — Indian grouping, because "120,000" is the wrong shape here. */
const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

/** Title-cases the corpus' occasional SHOUTED or lower-case labels without
 *  touching Devanagari or Bengali, which have no case. */
const label = (value: string) =>
  value.length > 3 && value === value.toUpperCase()
    ? value.charAt(0) + value.slice(1).toLowerCase()
    : value;

/** Descriptions longer than this start collapsed behind "Read more". */
const LONG_DESCRIPTION = 260;

/**
 * One scheme, as a dark glass panel that matches the voice stage.
 *
 * The order is the order a caller's questions come in: what is it, what do I
 * get, can I apply, what do I need, how. The money is the loudest thing on the
 * card; everything else is quiet until it is needed. The actions are pinned to
 * the bottom, so "Apply" is always one tap away however far someone scrolls.
 *
 * The card sizes itself to its container: give it a max height (the page does)
 * and everything above the actions scrolls, header included — on a phone the
 * sheet is short, and a pinned header would leave the content a sliver.
 */
export default function SchemeCard({
  scheme,
  language = "en",
  onDismiss,
  className,
}: SchemeCardProps) {
  /*
   * All four card languages are offered, always — the corpus holds native
   * hi/bn/mr for every scheme, whatever state it is filed under.
   *
   * A new card arrives in the conversation's language, so the caller's tab
   * choice is keyed on `(scheme, language)`: a new card stops matching and the
   * choice resets on its own, with no effect and no flash of the wrong script.
   */
  const key = `${scheme.scheme_id}:${language}`;
  const [picked, setPicked] = useState<{ key: string; language: Language } | null>(null);
  const shown = picked?.key === key ? picked.language : language;
  const setShown = (next: Language) => setPicked({ key, language: next });
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  const expanded = expandedFor === key;

  const translation: SchemeTranslation | undefined =
    shown === "en" ? undefined : scheme.translations[shown];

  /** Per-key fallback: a card can have a translated name and an English
   *  description, and showing the English one beats showing nothing. */
  const name = translation?.scheme_name || scheme.scheme_name;
  const description = translation?.description || scheme.description;
  const eligibilityText =
    translation?.eligibility_description || scheme.eligibility_description;
  const documents =
    translation?.documents_required?.length
      ? translation.documents_required
      : scheme.documents_required;

  const criteria = useMemo(() => {
    const e = scheme.eligibility;
    const out: { icon: React.ReactNode; text: string }[] = [];
    const icon = "size-4";

    // NULL means "unspecified — do not exclude", so an absent bound produces no
    // line at all rather than a "0 and above" that reads as a real rule.
    if (e.age_min != null || e.age_max != null) {
      out.push({
        icon: <CalendarRange aria-hidden className={icon} />,
        text:
          e.age_min != null && e.age_max != null
            ? `Age ${e.age_min}–${e.age_max}`
            : e.age_min != null
              ? `Age ${e.age_min}+`
              : `Age up to ${e.age_max}`,
      });
    }
    if (e.income_max != null) {
      out.push({
        icon: <BadgeIndianRupee aria-hidden className={icon} />,
        text: `Income up to ${rupees(e.income_max)}/yr`,
      });
    }
    if (e.gender?.length) {
      out.push({ icon: <Users aria-hidden className={icon} />, text: e.gender.map(label).join(", ") });
    }
    if (e.caste?.length) {
      out.push({ icon: <Users aria-hidden className={icon} />, text: e.caste.map(label).join(", ") });
    }
    if (e.occupation?.length) {
      out.push({
        icon: <ListChecks aria-hidden className={icon} />,
        text: e.occupation.map(label).join(", "),
      });
    }
    if (e.disability) {
      out.push({ icon: <Users aria-hidden className={icon} />, text: "Persons with disability" });
    }
    if (e.bpl_card) {
      out.push({ icon: <FileText aria-hidden className={icon} />, text: "BPL ration card" });
    }
    return out;
  }, [scheme.eligibility]);

  const tags = [
    scheme.metadata.state,
    scheme.metadata.category,
    scheme.metadata.level && label(scheme.metadata.level),
  ].filter(Boolean) as string[];

  const longDescription = (description?.length ?? 0) > LONG_DESCRIPTION;

  return (
    <article
      aria-labelledby={`scheme-${scheme.scheme_id}-name`}
      className={cn(
        "relative flex max-h-[80dvh] animate-rise flex-col overflow-hidden rounded-3xl",
        "bg-canvas/85 shadow-float ring-1 ring-white/10 backdrop-blur-2xl",
        className,
      )}
    >
      {/* ── Header ───────────────────────────────────────────────────────
          The same blue light as the stage, bleeding in from the top corner. */}
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto">
      <header className="relative px-5 pt-5 pb-4 sm:px-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(130% 120% at 0% 0%, oklch(0.5 0.2 262 / 0.45), transparent 60%)," +
              "radial-gradient(80% 90% at 100% 0%, oklch(0.62 0.17 235 / 0.18), transparent 70%)",
          }}
        />

        <div className="relative flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {tags.length > 0 && (
              <p className="mb-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-white/8 px-2.5 py-0.5 text-[0.75rem] font-semibold tracking-wide text-ink-muted ring-1 ring-white/10"
                  >
                    {tag}
                  </span>
                ))}
              </p>
            )}
            <h2
              id={`scheme-${scheme.scheme_id}-name`}
              className="text-[1.25rem] leading-tight font-extrabold tracking-[-0.025em] text-ink sm:text-[1.6rem]"
            >
              {name}
            </h2>
            {scheme.ministry && (
              <p className="mt-1 text-[0.875rem] text-ink-subtle">{scheme.ministry}</p>
            )}
          </div>

          {onDismiss && (
            <button
              type="button"
              aria-label="Close this scheme"
              onClick={onDismiss}
              className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-white/6 text-ink-muted ring-1 ring-white/10 transition-colors hover:bg-white/12 hover:text-ink"
            >
              <X aria-hidden className="size-5" />
            </button>
          )}
        </div>

        {/* Language switch. Each option is written in its own script: someone
            who needs the Bengali reading may not be able to read "Bengali". */}
        <div
          role="tablist"
          aria-label="Card language"
          className="relative mt-4 inline-flex rounded-full bg-white/6 p-1 ring-1 ring-white/10"
        >
          {CARD_LANGUAGES.map((option) => {
            const active = shown === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setShown(option.code)}
                className={cn(
                  "min-h-10 rounded-full px-3.5 text-[0.875rem] font-semibold transition-colors",
                  active ? "bg-primary text-on-primary" : "text-ink-muted hover:text-ink",
                )}
              >
                {option.native}
              </button>
            );
          })}
        </div>
      </header>

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      <div className="space-y-6 border-t border-white/8 px-5 py-5 sm:px-6">
        {description && (
          <div>
            <p
              className={cn(
                "text-[1rem] leading-relaxed text-ink/90",
                longDescription && !expanded && "line-clamp-4",
              )}
            >
              {description}
            </p>
            {longDescription && (
              <button
                type="button"
                onClick={() => setExpandedFor(expanded ? null : key)}
                className="mt-1 min-h-9 text-[0.875rem] font-semibold text-primary hover:text-primary-hover"
              >
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>
        )}

        {scheme.benefits.length > 0 && (
          <Section icon={<BadgeIndianRupee aria-hidden className="size-4" />} title="What you get">
            <ul className="space-y-2.5">
              {scheme.benefits.map((benefit, i) => {
                const hasAmount = benefit.amount != null && benefit.amount !== "";
                return (
                  <li
                    key={i}
                    className="relative overflow-hidden rounded-2xl bg-linear-to-br from-primary/22 via-primary/8 to-transparent px-4 py-3.5 ring-1 ring-primary/25"
                  >
                    {hasAmount && (
                      <p className="bg-linear-to-r from-accent-strong to-primary bg-clip-text text-[1.6rem] leading-tight font-extrabold tracking-[-0.02em] text-transparent">
                        {typeof benefit.amount === "number" ? rupees(benefit.amount) : benefit.amount}
                      </p>
                    )}
                    <p
                      className={cn(
                        "text-[0.9375rem] leading-relaxed",
                        hasAmount ? "mt-0.5 text-ink-muted" : "text-ink",
                      )}
                    >
                      {benefit.description}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {(criteria.length > 0 || eligibilityText) && (
          <Section icon={<ListChecks aria-hidden className="size-4" />} title="Who can apply">
            {criteria.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {criteria.map((item, i) => (
                  <li
                    key={i}
                    className="inline-flex items-center gap-2 rounded-full bg-white/6 py-1.5 pr-3.5 pl-2.5 text-[0.875rem] font-semibold text-ink ring-1 ring-white/10"
                  >
                    <span className="text-primary">{item.icon}</span>
                    {item.text}
                  </li>
                ))}
              </ul>
            )}
            {eligibilityText && (
              <p className="text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-ink-muted">
                {eligibilityText}
              </p>
            )}
          </Section>
        )}

        {documents.length > 0 && (
          <Section icon={<FileText aria-hidden className="size-4" />} title="Papers to carry">
            <ul className="space-y-1.5">
              {documents.map((doc, i) => {
                const optional = doc.is_mandatory === false;
                return (
                  <li key={i} className="flex items-start gap-2.5 text-[0.9375rem] leading-snug">
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                        optional
                          ? "ring-1 ring-white/20"
                          : "bg-primary/20 text-primary ring-1 ring-primary/40",
                      )}
                    >
                      {!optional && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className={optional ? "text-ink-muted" : "text-ink"}>
                      {doc.name}
                      {optional && (
                        <span className="ml-1.5 text-[0.8125rem] text-ink-subtle">(optional)</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {scheme.objectives.length > 0 && (
          <Section icon={<Target aria-hidden className="size-4" />} title="Purpose">
            <ul className="space-y-1.5">
              {scheme.objectives.map((objective, i) => (
                <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink-muted">
                  <span aria-hidden className="mt-2.5 size-1 shrink-0 rounded-full bg-primary" />
                  {objective}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {scheme.application_process && (
          <Section icon={<ListChecks aria-hidden className="size-4" />} title="How to apply">
            {/* Pre-wrapped: `_process_text` flattens the structured steps into
                text with its own line breaks. */}
            <p className="text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-ink-muted">
              {scheme.application_process}
            </p>
          </Section>
        )}

        {scheme.helpline && (
          <p className="flex items-center gap-2 text-[0.9375rem] text-ink-muted">
            <Phone aria-hidden className="size-4 text-primary" />
            Helpline{" "}
            <a
              href={`tel:${scheme.helpline.replace(/[^\d+]/g, "")}`}
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              {scheme.helpline}
            </a>
          </p>
        )}
      </div>

      </div>

      {/* ── Actions — pinned ─────────────────────────────────────────────── */}
      {(scheme.application_url || scheme.source_url || scheme.helpline) && (
        <footer className="flex shrink-0 items-center gap-2 border-t border-white/8 bg-canvas/60 px-4 py-3 sm:px-6 sm:py-4">
          {scheme.application_url && (
            <a
              href={scheme.application_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[radial-gradient(circle_at_30%_20%,oklch(0.78_0.14_240),oklch(0.55_0.2_262))] px-5 font-semibold text-white shadow-[0_0_32px_-8px_oklch(0.6_0.2_255/0.8)] transition-transform active:scale-[0.98]"
            >
              <span className="sm:hidden">Apply</span>
              <span className="hidden sm:inline">Apply on the official site</span>
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
          {scheme.source_url && (
            <a
              href={scheme.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/6 px-4 font-semibold text-ink ring-1 ring-white/12 transition-colors hover:bg-white/12"
            >
              Details
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
          {scheme.helpline && (
            <a
              href={`tel:${scheme.helpline.replace(/[^\d+]/g, "")}`}
              aria-label={`Call the helpline, ${scheme.helpline}`}
              title={scheme.helpline}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-white/6 text-primary ring-1 ring-white/12 transition-colors hover:bg-white/12"
            >
              <Phone aria-hidden className="size-[1.1rem]" />
            </a>
          )}
        </footer>
      )}
    </article>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-[0.75rem] font-bold tracking-[0.12em] text-ink-subtle uppercase">
        <span className="text-primary">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}
