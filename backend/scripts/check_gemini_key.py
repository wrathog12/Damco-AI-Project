"""
Does this Gemini key work, and is it free tier or pay-as-you-go?

    python backend/scripts/check_gemini_key.py            # model checks + burst test
    python backend/scripts/check_gemini_key.py --burst 0  # model checks only

Reads GEMINI_API_KEY like the app does (environment first, then the .env files).
The key itself is never printed — only its last four characters.

There is no API that reports a key's billing tier; AI Studio's billing pages
are the only direct source. So this reads it off the API's behaviour:

  1. One tiny call to each model the app uses (`EMBEDDING_MODEL`, `LLM_MODEL`).
     A 402 "prepayment credits depleted" means a paid (prepay) project with no
     credit; a 429 naming a `free_tier` quota means the free tier.
  2. A burst of tiny embedding requests sent at once. Free-tier keys have a low
     requests-per-minute cap and answer the overflow with 429s whose message
     names a `free_tier` quota metric. Paid keys sail through.

Cost on a paid key: about 10 tokens per request, i.e. fractions of a cent for
the default burst. On a free key it costs nothing but uses some of the day's
free requests.
"""
import argparse
import asyncio
import re
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from google import genai                    # noqa: E402
from google.genai import types              # noqa: E402

from config import settings                 # noqa: E402


def classify(exc: BaseException) -> str:
    text = str(exc)
    if "free_tier" in text.lower() or "freetier" in text.lower():
        limit = re.search(r"limit:\s*(\d+)", text)
        return f"FREE TIER quota hit{f' (limit {limit.group(1)})' if limit else ''}"
    if "402" in text or "prepayment" in text.lower():
        return "PAID (prepay) — but out of credit: top up in AI Studio → Billing"
    if "429" in text or "RESOURCE_EXHAUSTED" in text:
        return "rate limited (tier not named in the error)"
    if "API_KEY_INVALID" in text or "API key not valid" in text:
        return "INVALID KEY"
    if "403" in text or "PERMISSION_DENIED" in text:
        return "PERMISSION DENIED — key blocked, or the API is not enabled for its project"
    if "404" in text or "NOT_FOUND" in text:
        return "MODEL NOT AVAILABLE to this key"
    return f"error: {text[:160]}"


async def check_models(client: genai.Client) -> bool:
    ok = True
    try:
        r = await client.aio.models.embed_content(
            model=settings.embedding_model, contents="pm kisan scheme",
            config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY",
                                            output_dimensionality=settings.embedding_dim))
        print(f"  embeddings  {settings.embedding_model:<24} OK ({len(r.embeddings[0].values)} dims)")
    except Exception as exc:                                    # noqa: BLE001
        ok = False
        print(f"  embeddings  {settings.embedding_model:<24} {classify(exc)}")
    try:
        r = await client.aio.models.generate_content(
            model=settings.llm_model, contents="Reply with the single word: ok",
            config=types.GenerateContentConfig(max_output_tokens=5))
        print(f"  chat        {settings.llm_model:<24} OK (replied {(r.text or '').strip()[:12]!r})")
    except Exception as exc:                                    # noqa: BLE001
        ok = False
        print(f"  chat        {settings.llm_model:<24} {classify(exc)}")
    return ok


async def burst(client: genai.Client, n: int) -> str:
    """Send `n` tiny embedding requests at once and see how the API copes."""
    cfg = types.EmbedContentConfig(task_type="RETRIEVAL_QUERY", output_dimensionality=8)

    async def one(i: int):
        try:
            await client.aio.models.embed_content(
                model=settings.embedding_model, contents=f"probe {i}", config=cfg)
            return None
        except Exception as exc:                                # noqa: BLE001
            return exc

    results = await asyncio.gather(*(one(i) for i in range(n)))
    errors = [e for e in results if e is not None]
    ok = n - len(errors)
    print(f"  burst       {n} requests at once: {ok} succeeded, {len(errors)} refused")
    if not errors:
        return "PAY-AS-YOU-GO (very likely): no free-tier throttling at this burst size"
    kinds = sorted({classify(e) for e in errors})
    for k in kinds:
        print(f"              → {k}")
    if any(k.startswith("FREE TIER") for k in kinds):
        return "FREE TIER: the API throttled the burst against a free_tier quota"
    if any(k.startswith("PAID") for k in kinds):
        return "PAID (prepay) with no credit left"
    return "UNCLEAR: requests were refused, but the error did not name the tier"


async def main() -> int:
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--burst", type=int, default=150,
                   help="tiny embedding requests to send at once (0 to skip)")
    args = p.parse_args()

    key = settings.gemini_api_key
    if not key:
        print("GEMINI_API_KEY is not set (environment, .env or backend/.env).")
        return 2
    print(f"Gemini key …{key[-4:]}")
    client = genai.Client(api_key=key)

    models_ok = await check_models(client)
    verdict = None
    if args.burst > 0:
        verdict = await burst(client, args.burst)
    print()
    if verdict:
        print(f"Verdict: {verdict}")
    elif models_ok:
        print("Verdict: key works for both models (run with --burst to check the tier)")
    else:
        print("Verdict: the key does not work for this app — see the lines above")
    return 0 if models_ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
