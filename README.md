<div align="center">

# 🗣️ Bhasha-Agent

### Real-Time Multilingual Voice AI for Indian Government Welfare Schemes

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Pipecat](https://img.shields.io/badge/Pipecat-1.9-FF6B35?style=for-the-badge)](https://github.com/pipecat-ai/pipecat)
[![Gemini](https://img.shields.io/badge/Gemini_3.5-Flash_Lite-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://postgresql.org)
[![Qdrant](https://img.shields.io/badge/Qdrant-1.12-DC382D?style=for-the-badge)](https://qdrant.tech)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

*Bridging the language barrier between citizens and welfare — one voice at a time.*

</div>

---

## 📖 What is Bhasha-Agent?

**Bhasha-Agent** is a production-grade, real-time voice assistant that helps Indian citizens discover government welfare schemes they are eligible for. Users simply **speak** — in Hindi, English, Hinglish, Bengali, Marathi, or other regional languages — and the agent responds conversationally, searching a curated corpus of **1,786 schemes** across **all Indian states** and Central Government programs.

The system is **anonymous-first**: no login wall, no OTP screen before value is delivered. A first-time caller talks to the agent immediately. Login is what you do when you want *more* — saved profile, conversation memory, and a larger turn allowance.

The whole app is built to run on **free hosting tiers**: the frontend on Vercel, the backend on Render, Postgres on Neon and the vector index on Qdrant Cloud.

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│              FRONTEND  (Next.js 16 + React 19)  — Vercel         │
│                                                                  │
│  ┌────────────┐  ┌──────────┐  ┌───────────┐  ┌──────────────┐   │
│  │ Voice Aura │  │  Lyrics  │  │ Text Chat │  │ Scheme Card  │   │
│  └─────┬──────┘  └────┬─────┘  └─────┬─────┘  └──────┬───────┘   │
│        └──────────────┴──────┬───────┘               │           │
│          Pipecat React SDK (WebRTC)   RTVI messages ─┘           │
│          /api/*, /chat, /health proxied to the backend           │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│              BACKEND  (FastAPI + Pipecat 1.9)  — Render          │
│                                                                  │
│  POST /api/offer ──► PipelineWorker (one per caller)             │
│  ┌───────────────────────────────────────────────────────────┐   │
│  │  transport.input()                                        │   │
│  │       ↓                                                   │   │
│  │  STT (Sarvam Saaras v3, multilingual)                     │   │
│  │       ↓                                                   │   │
│  │  LanguageTagger  →  auto-detect & switch voice            │   │
│  │       ↓                                                   │   │
│  │  User Aggregator  (VAD: SmartTurnAnalyzerV3)              │   │
│  │       ↓                                                   │   │
│  │  QuotaGate  →  per-turn metering & refusal                │   │
│  │       ↓                                                   │   │
│  │  LLM (Gemini 3.5 Flash-Lite)  →  tool calls               │   │
│  │       ↓                                                   │   │
│  │  TTS (Sarvam Bulbul v3)  →  sentence-by-sentence          │   │
│  │       ↓                                                   │   │
│  │  transport.output()  →  CallCloser                        │   │
│  └───────────────────────────────────────────────────────────┘   │
│                           │                                      │
│               ┌───────────┴───────────┐                          │
│               ▼                       ▼                          │
│  ┌──────────────────────┐  ┌──────────────────────┐              │
│  │  PostgreSQL (Neon)   │  │  Qdrant (Cloud)      │              │
│  │  ───────────────     │  │  ──────────────      │              │
│  │  1,786 schemes       │  │  Dense + Sparse      │              │
│  │  Translations (hi,   │  │  Hybrid search       │              │
│  │    bn, mr)           │  │  RRF fusion          │              │
│  │  User profiles       │  │  Hard state filters  │              │
│  │  Conversations       │  │                      │              │
│  │  OTP / Auth          │  │                      │              │
│  └──────────────────────┘  └──────────────────────┘              │
└──────────────────────────────────────────────────────────────────┘
```

> **One session = one pipeline.** Each caller gets an isolated `PipelineWorker` — no shared conversation history, no cross-caller card leaks. This is the core v2 fix over v1.

---

## ⚡ Key Features

### 🎙️ Real-Time Voice Conversation
- **Sub-2s latency** via WebRTC (Pipecat transport), not WebSocket audio hacks
- **Sentence-by-sentence streaming** — TTS begins on the first sentence while the LLM generates the next
- **Barge-in support** — interrupt the agent mid-sentence and it instantly stops and listens
- **Stop button** — cut the agent off without speaking over it; the call stays open
- **Smart turn-taking** — `SmartTurnAnalyzerV3` with configurable endpointing prevents premature inference

### 🌐 Multilingual (7+ Languages)
- Hindi, English, Hinglish, Bengali, Marathi — full voice + card translations
- Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi — voice switching supported
- **Auto-detection** per utterance via Sarvam Saaras's language detection
- **Script-aware matching** — Hinglish and Devanagari Hindi are the same *language* but different *scripts*

### 🧠 Intelligent Scheme Discovery
- **1,786 schemes** harvested from myScheme.gov.in's API, stored in Postgres
- **Hybrid retrieval** — dense + sparse vectors in Qdrant, fused with Reciprocal Rank Fusion (RRF)
- **Hard state filters** on every prefetch — a Bihar query **never** returns a Maharashtra scheme
- **Deterministic eligibility** — `check_eligibility` is rules evaluation, never vector similarity
- **NULL = unspecified** — missing data never excludes a scheme; no false "ineligible" verdicts

### 🔐 Privacy & Auth (DPDP Act Compliant)
- **Anonymous-first** — no login wall; OTP login only when users want more turns or saved profiles
- **AES-256-GCM encryption at rest** for all personal data (profiles, transcripts, eligibility reasons)
- **Per-turn quota enforcement** — 10 free turns per rolling 24 hours anonymously, 100 after phone login; metered on both voice and text paths, enforced server-side
- **OTP login** with HMAC-hashed codes, rotating refresh tokens, and family-based theft detection
- **DPDP erasure** — `DELETE /api/me` cascades across all tables; three separate deletion endpoints
- **Enforced retention** — transcripts 90 days, interactions 365 days, swept automatically

### 🎨 Minimal Voice-First UI
- **Full-screen voice stage** on a black-and-blue canvas — the landing page *is* the assistant
- **Voice-reactive art** — blue light that is pushed apart by sound: a black core swells with the voice and repels the glow outward (pure CSS, driven by live audio levels, no re-renders)
- **Lyrics-style transcript** — the current sentence is large and bright, past lines fade upward, and the agent's line fills in word by word as it is actually spoken
- **Three controls** — Talk/Mute, Stop (interrupt the agent) and End
- **Scheme card** slides in over the call — a bottom sheet on phones, a side panel on desktop — with the amount you get up front, eligibility chips, a document checklist, and a pinned "Apply" button; switchable between English, हिन्दी, বাংলা and मराठी
- **Text chat** one tap away ("Type instead") for noisy or shared rooms
- **Profile, eligible-schemes and OTP login pages** in the same theme
- **Eclipse logo** — a black disc over a glowing blue orb; also the favicon (SVG, `.ico` and Apple touch icon)

### ☁️ Free-Tier Cloud Deployment
- **Two services** — `frontend/` on Vercel, `backend/` on Render (`render.yaml` Blueprint)
- **Same-origin API** — Vercel proxies `/api/*`, `/chat` and `/health` to Render, so cookies stay first-party and no CORS setup is needed
- **Hosted-database friendly** — paste a Neon/Supabase/Render Postgres URL as-is; it is rewritten for asyncpg
- **TURN support** — Render only routes HTTP, so call audio relays through a TURN server served to the browser by `/api/ice-servers`
- Fits Render's free 512 MB (the backend idles at ~260 MB)

### 🧪 Comprehensive Test Suite
- `verify_retrieval.py` — retrieval correctness, state-filter regression gate, NULL invariant
- `two_callers.py` — two live WebRTC callers are isolated (the v1 defect is gone)
- `barge_in.py` — talking over the bot interrupts it
- `verify_quota.py` — identity, metering, spoken refusal (HTTP + voice)
- `verify_auth.py` — OTP, promotion, rotation, replay, erasure
- `verify_profiles.py` — consent, encryption at rest, memory, cascade deletion
- `chat_query_set.py` — 8 fixed queries through the tool loop, comparable across changes

---

## 🛠️ Tech Stack

| Layer | Technology | Role |
|-------|-----------|------|
| **Frontend** | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Voice stage, profile management, scheme browsing |
| **Frontend SDK** | Pipecat React SDK + Small WebRTC Transport | Real-time voice session management |
| **Backend** | FastAPI, Uvicorn, Pipecat 1.9 | REST API, WebRTC signalling, voice pipeline |
| **LLM** | Gemini 3.5 Flash-Lite (`google-genai` SDK) | Conversational AI with native tool calling |
| **Speech-to-Text** | Sarvam Saaras v3 (streaming, multilingual) | Real-time transcription |
| **Text-to-Speech** | Sarvam Bulbul v3 | Natural multilingual voice synthesis |
| **Database** | PostgreSQL 17 (canonical store) | Schemes, translations, users, auth, profiles |
| **Vector Search** | Qdrant 1.12 (dense + sparse hybrid) | Semantic scheme retrieval with RRF fusion |
| **Embeddings** | Gemini Embedding API | Dense vectors for Qdrant index |
| **Auth** | JWT (access) + Opaque rotating tokens (refresh) | Stateless verification + theft detection |
| **Encryption** | AES-256-GCM with AAD binding | Personal data encryption at rest |
| **ORM** | SQLAlchemy 2.0 (async) + Alembic | Schema management and migrations |
| **Hosting** | Vercel (frontend), Render (backend), Neon (Postgres), Qdrant Cloud | Free-tier production deployment |
| **Local infrastructure** | Docker Compose | Postgres + Qdrant for development |
| **Voice relay** | TURN (Metered.ca / Cloudflare) | WebRTC audio through Render's HTTP-only network |
| **Ingestion** | myScheme API harvester → Postgres → Qdrant | Offline batch pipeline (1,786 schemes) |

---

## 📁 Project Structure

```
Damco-AI-Project/
├── backend/                     # → Render
│   ├── main.py                  # FastAPI app, endpoints, Pipecat worker
│   ├── config.py                # Pydantic settings (all env vars)
│   ├── requirements.txt
│   ├── .python-version          # 3.12, read by Render
│   ├── auth/                    # Identity, OTP, JWT, crypto
│   │   ├── identity.py          # current_user — always succeeds
│   │   ├── routes.py            # /api/auth/* endpoints
│   │   ├── tokens.py            # JWT access + opaque refresh
│   │   ├── anon.py              # HMAC-signed anonymous cookies
│   │   ├── otp.py               # OTP provider (stub / msg91)
│   │   ├── crypto.py            # AES-256-GCM encrypt/decrypt
│   │   └── phone.py             # E.164 normalisation
│   ├── voice/                   # Pipecat voice pipeline
│   │   ├── pipeline.py          # run_session — one per caller
│   │   ├── llm.py               # Gemini chat + tool loop
│   │   ├── prompts.py           # System prompt, few-shots, greeting
│   │   ├── quota_gate.py        # Per-turn quota enforcement
│   │   ├── stt.py               # Sarvam STT (batch benchmark)
│   │   ├── tts.py               # Sarvam TTS (batch benchmark)
│   │   └── transport.py         # WebRTC transport + STUN/TURN servers
│   ├── tools/                   # LLM tool implementations
│   │   ├── registry.py          # Single source of truth for tools
│   │   ├── search.py            # search_schemes
│   │   ├── eligibility.py       # check_eligibility
│   │   ├── details.py           # get_scheme_details
│   │   ├── card.py              # show_scheme_card
│   │   └── end_call.py          # end_call
│   ├── services/                # Business logic
│   │   ├── schemes.py           # Hybrid retrieval + label normalisation
│   │   ├── auth.py              # OTP + login logic
│   │   ├── quota.py             # Atomic turn accounting
│   │   ├── profiles.py          # Encrypted profile CRUD + memory
│   │   ├── conversations.py     # Transcript persistence
│   │   ├── eligibility.py       # Rules-based verdict caching
│   │   └── retention.py         # Automated data sweep
│   ├── models/                  # SQLAlchemy ORM
│   │   ├── scheme.py            # Scheme + SchemeTranslation
│   │   ├── identity.py          # User (anon + verified)
│   │   ├── auth.py              # OTP challenges, refresh tokens
│   │   └── profile.py           # Profiles, conversations, messages
│   ├── search/                  # Vector search
│   │   ├── qdrant_index.py      # Hybrid (dense+sparse) retrieval
│   │   └── sparse.py            # BM25 sparse encoder
│   ├── db/                      # Database engine + base
│   ├── migrations/              # Alembic migrations
│   ├── ingestion/               # Offline data pipeline
│   │   ├── harvest.py           # myScheme API → disk
│   │   ├── load.py              # disk → Postgres
│   │   ├── index_schemes.py     # Postgres → Qdrant
│   │   └── normalize.py         # Field cleaning & translation
│   ├── scripts/                 # Verification & ops scripts
│   │   ├── verify_retrieval.py  # P1 gate
│   │   ├── two_callers.py       # P2 gate — caller isolation
│   │   ├── barge_in.py          # P2 gate — interruption
│   │   ├── verify_quota.py      # P3.1 gate — quota
│   │   ├── verify_auth.py       # P3.2 gate — auth
│   │   ├── verify_profiles.py   # P3.3 gate — profiles
│   │   ├── chat_query_set.py    # Regression queries
│   │   ├── check_config.py      # Config + connectivity check
│   │   └── purge_expired.py     # Retention sweep
│   └── embeddings/              # Embedding utilities
│
├── frontend/                    # → Vercel
│   ├── next.config.ts           # Proxies /api/*, /chat, /health to BACKEND_URL
│   ├── app/
│   │   ├── page.tsx             # Voice stage (landing page) + text mode
│   │   ├── login/page.tsx       # OTP login flow
│   │   ├── profile/page.tsx     # Eligibility facts form
│   │   ├── schemes/page.tsx     # Eligible schemes list
│   │   ├── privacy/page.tsx     # Privacy notice & consent
│   │   ├── providers.tsx        # Session, auth and language providers
│   │   ├── layout.tsx           # Root layout, header, footer
│   │   ├── globals.css          # Black-and-blue tokens, lyrics + logo styles
│   │   ├── icon.svg             # Favicon (+ favicon.ico, apple-icon.png)
│   │   └── components/
│   │       ├── VoiceSession.tsx  # Call lifecycle, Talk/Stop/End controls
│   │       ├── VoiceAura.tsx     # Voice-reactive gradient art
│   │       ├── LyricsTranscript.tsx # Lyrics-style scrolling transcript
│   │       ├── SchemeCard.tsx    # Multilingual scheme detail card
│   │       ├── TextChat.tsx      # Text chat interface
│   │       ├── Logo.tsx          # Eclipse mark + wordmark
│   │       ├── QuotaPill.tsx     # Turns-left display
│   │       ├── SiteHeader.tsx    # Navigation header
│   │       ├── SiteFooter.tsx    # Footer (hidden on the voice stage)
│   │       └── LanguageSwitcher.tsx
│   └── lib/
│       ├── api.ts               # Typed API client
│       ├── types.ts             # TypeScript interfaces
│       └── config.ts            # Endpoint configuration
│
├── render.yaml                  # Render Blueprint for the backend
├── DEPLOYMENT.md                # Step-by-step free-tier deployment guide
├── docker-compose.yml           # Local Postgres 17 + Qdrant 1.12
└── .env.example                 # Infrastructure variables (see also backend/, frontend/)
```

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.12** (3.10+ works), **Node.js 20.9+**, **Docker** (for local Postgres & Qdrant)
- API keys from:

| Service | Purpose | Sign Up |
|---------|---------|---------|
| **Google AI (Gemini)** | LLM + Embeddings | [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| **Sarvam AI** | Speech-to-Text + Text-to-Speech | [dashboard.sarvam.ai](https://dashboard.sarvam.ai) |

### 1. Clone & Configure

```bash
git clone https://github.com/wrathog12/Damco-AI-Project.git
cd Damco-AI-Project

# Configure environment variables
cp .env.example .env              # Root: GEMINI_API_KEY, POSTGRES_*, QDRANT_*
cp backend/.env.example backend/.env   # Backend: SARVAM_API_KEY
```

### 2. Start Infrastructure

```bash
docker compose up -d              # Postgres 17 + Qdrant 1.12
docker compose ps                 # Both should read "healthy"
```

### 3. Backend Setup

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Apply database migrations
alembic upgrade head

# Verify configuration & connectivity
python scripts/check_config.py

# Start the server
python main.py                    # http://localhost:8000
```

### 4. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local        # BACKEND_URL=http://localhost:8000 (proxied)
npm run dev                       # http://localhost:3000
```

Open http://localhost:3000, tap the mic and ask. The page proxies API calls to
the backend on :8000, so both must be running.

### 5. Quick Smoke Tests

```bash
# Health check (corpus stats, privacy config)
curl http://localhost:8000/health

# Text chat (no voice needed)
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Show me education schemes in Bihar", "language": "en"}'

# Browser voice test (no frontend needed)
open http://localhost:8000/client
```

---

## ⚙️ Configuration

Settings come from environment variables (or `.env` files). The ones you are most likely to touch:

**Backend** (`backend/.env`; `GEMINI_API_KEY` and infrastructure values in the repo-root `.env`)

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | LLM and embeddings |
| `SARVAM_API_KEY` | Speech-to-text and text-to-speech (one key for both) |
| `DATABASE_URL` | Postgres; a hosted provider's `postgres://…?sslmode=require` URL works as-is |
| `QDRANT_URL`, `QDRANT_API_KEY` | Vector index (API key only for Qdrant Cloud) |
| `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Voice relay — required on Render |
| `JWT_SECRET`, `PROFILE_ENCRYPTION_KEY` | Signing and encryption secrets; never change the encryption key after launch |
| `COOKIE_SECURE`, `COOKIE_SAMESITE` | `true` / `lax` on HTTPS deployments |
| `ANON_TURN_QUOTA`, `USER_TURN_QUOTA` | Free turns per 24 h (default 10 / 100) |
| `STT_MODEL`, `TTS_MODEL`, `TTS_VOICE_ID` | Sarvam models and voice (default `saaras:v3`, `bulbul:v3`, `priya`) |

**Frontend** (`frontend/.env.local`, or Vercel project settings)

| Variable | Purpose |
|----------|---------|
| `BACKEND_URL` | Where the API proxy points: `http://localhost:8000` locally, your Render URL in production |

---

## ☁️ Deployment

| Piece | Host | Folder |
|-------|------|--------|
| Frontend | Vercel (Hobby) | `frontend/` |
| Backend | Render (Free web service, `render.yaml`) | `backend/` |
| Postgres | Neon or Supabase (free) | — |
| Vector index | Qdrant Cloud (free 1 GB) | — |
| Voice relay | Metered.ca Open Relay or Cloudflare TURN | — |

In short: create the databases, load the schemes into them from your machine,
deploy the backend as a Render Blueprint, then import the repo on Vercel with
**Root Directory `frontend`** and `BACKEND_URL` set to the Render URL.
[DEPLOYMENT.md](DEPLOYMENT.md) has every step, including free-tier caveats
(Render sleeps after 15 minutes idle; OTP codes go to the logs until an SMS
provider is configured).

---

## 🔌 API Endpoints

### Conversational Surface (never refuses — anonymous-first)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Corpus stats, privacy config, profiles enabled |
| `POST` | `/chat` | Text chat with tool calling (optional `conversation_id`) |
| `GET` | `/api/quota` | Turns remaining (establishes anonymous identity) |
| `GET` | `/api/ice-servers` | STUN/TURN servers for the browser's WebRTC connection |
| `POST` | `/api/offer` | WebRTC signalling — start a voice session |
| `PATCH` | `/api/offer` | Trickle ICE candidates |
| `GET` | `/client` | Pipecat dev UI for voice testing |

During a call, the client can send the RTVI message `stop_speaking` to interrupt the agent (the Stop button).

### Account Surface (may refuse with 400/401/403/429)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/request-otp` | Send OTP to phone |
| `POST` | `/api/auth/verify-otp` | Verify OTP, get tokens |
| `POST` | `/api/auth/refresh` | Rotate refresh token |
| `POST` | `/api/auth/logout` | Revoke refresh family |
| `GET` | `/api/me` | Who am I (masked phone) |
| `DELETE` | `/api/me` | DPDP erasure — cascades everything |
| `POST` | `/api/me/consent` | Agree to privacy notice |
| `GET/PUT/DELETE` | `/api/me/profile` | Eligibility facts CRUD |
| `DELETE` | `/api/me/history` | Erase transcripts, keep account |
| `GET` | `/api/me/eligible` | Schemes matching saved profile |

---

## 🔄 Data Pipeline

The ingestion pipeline is an **offline batch job**, not part of the request path:

```
myScheme.gov.in API  ──►  harvest_schemes.py  ──►  JSON on disk
                                                        │
                          load_schemes.py  ◄────────────┘
                                │
                          PostgreSQL 17  (1,786 schemes + translations)
                                │
                          build_index.py
                                │
                          Qdrant 1.12  (dense + sparse vectors)
```

- **1,786 schemes** with native Hindi, Bengali, Marathi translations (5,358 translation rows)
- Rate-limited at 5 req/s against the government API
- Incremental: only embeds schemes whose `content_hash` changed
- The corpus is **final** — no more scraping is wanted

---

## 🧪 Verification Scripts

All scripts live in `backend/scripts/` and serve as the project's test gates:

| Script | What it Proves |
|--------|---------------|
| `check_config.py` | Config resolved correctly, Postgres & Qdrant reachable |
| `verify_retrieval.py` | Hybrid search returns correct schemes, state filter holds, NULL invariant |
| `chat_query_set.py` | 8 fixed queries produce correct tool calls and responses |
| `two_callers.py` | Two simultaneous WebRTC callers are fully isolated |
| `barge_in.py` | Interrupting the bot stops playback immediately |
| `verify_quota.py` | Anonymous quota enforced on HTTP and voice paths |
| `verify_auth.py` | OTP flow, quota promotion, token rotation, replay detection |
| `verify_profiles.py` | Consent, AES-256-GCM encryption, memory, cascade deletion |
| `purge_expired.py` | Retention sweep deletes expired data correctly |

---

## 📜 Migration from v1

The v2 rewrite addressed fundamental architectural flaws:

| Area | v1 (Old) | v2 (Current) |
|------|----------|-------------|
| **Voice Framework** | FastRTC + hand-rolled WebRTC | Pipecat 1.9 (managed pipeline per caller) |
| **LLM** | Groq (Llama-3.3-70B / gpt-oss-120b) | Gemini 3.5 Flash-Lite (`google-genai` native SDK) |
| **STT / TTS** | Deepgram Nova-3 / Cartesia Sonic-2 | Sarvam Saaras v3 / Bulbul v3 (one key) |
| **Knowledge Base** | In-memory JSON (172 schemes) | Postgres + Qdrant hybrid (1,786 schemes) |
| **Session Isolation** | Global `conversation_history` (shared) | Per-caller `PipelineWorker` (isolated) |
| **Card Delivery** | Separate WebSocket (`/ws/cards`) | RTVI server messages (same WebRTC transport) |
| **Auth** | None | Anonymous-first + OTP login + JWT |
| **Personal Data** | Not stored | AES-256-GCM encrypted profiles + transcripts |
| **Quota** | None | Atomic per-turn metering, spoken refusal |
| **Frontend** | Raw `RTCPeerConnection` | Pipecat React SDK; full-screen voice stage with reactive art and lyrics-style transcript |
| **Hosting** | Single local machine | Vercel + Render + Neon + Qdrant Cloud, free tiers |
| **Data Ingestion** | Crawl4AI web scraper | myScheme API harvester (structured, resumable) |

---

<div align="center">

**Built with ❤️ for India's citizens**

*Making government welfare schemes accessible through the power of voice AI*

</div>
