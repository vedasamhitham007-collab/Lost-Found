# ReFind — AI-Powered Agentic Lost & Found Platform

ReFind autonomously connects lost-item reports with found-item submissions using multimodal Gemini Vision extraction, `pgvector` semantic similarity + geospatial/temporal scoring, zero-leak ownership verification Q&A, Realtime notifications & chat, and QR/code-confirmed handovers.

---

## Architecture

```mermaid
flowchart LR
  U["User (Owner / Finder)"] -->|"Report Lost / Found"| API["Next.js Route Handlers"]
  API -->|"Step 1"| IA["IntakeAgent (Gemini 2.5 Flash + OCR)"]
  IA -->|"search_text"| EMB["text-embedding-004 (768d)"]
  EMB -->|"Store item + vector"| DB[("Supabase Postgres + pgvector + RLS")]
  DB -->|"Step 2: match_candidates RPC"| MA["MatchingAgent (Weighted Scoring + Top-3 Reasoning)"]
  MA -->|"Score >= 60"| NA["NotificationAgent (Supabase Realtime + Resend)"]
  U -->|"Claim Match"| VA["VerificationAgent (3 Questions + Fuzzy Judge)"]
  VA -->|"Pass >= 2/3 (>0.7 conf)"| HA["HandoverAgent (Pickup + 6-Digit Code + QR)"]
  HA -->|"In-app Chat & Confirm"| RES["Case Resolved"]
  IA & MA & VA & NA & HA -->|"Log every step"| AE["agent_events Timeline"]
```

---

## Agent Responsibilities

1. **IntakeAgent (`lib/agents/intake-agent.ts`)**
   - Extracts structured JSON (`category`, `brand`, `model`, `primary_color`, `secondary_colors[]`, `material`, `size`, `distinctive_features[]`, `condition`, `text_on_item` OCR, `summary`, `search_text`) from up to 3 photos and free-text metadata.
   - Generates a 768-dimension vector via `text-embedding-004`.
   - Detects vague/blurry submissions and returns up to 2 follow-up `clarification_questions`.
   - Protects against prompt injection by wrapping untrusted user inputs in XML delimiters.
2. **MatchingAgent (`lib/agents/matching-agent.ts`)**
   - Queries opposite-type open/matched items using the `match_candidates` pgvector HNSW RPC (with keyword-overlap fallback when embeddings are unavailable).
   - Re-ranks top 10 in TypeScript using the weighted scoring formula, generates Gemini natural-language `"why this might match / why it might not"` explanations for the top 3, and surfaces matches scoring ≥ `MATCH_SCORE_THRESHOLD` (default `60`).
3. **VerificationAgent (`lib/agents/verification-agent.ts`)**
   - Generates 3 specific ownership questions from the finder's private `hidden_details` and extracted attributes without leaking answers or repeating public details.
   - Evaluates answers server-side (`correct | partial | incorrect` + confidence) with semantic/fuzzy tolerance.
   - Passes at ≥ 2.0 points (correct = 1, partial = 0.5) with average confidence > 0.7; otherwise allows 1 retry with fresh questions before locking for admin manual review.
4. **NotificationAgent (`lib/agents/notification-agent.ts`)**
   - Generates friendly contextual copy and inserts Realtime `notifications` rows (plus optional Resend email when `ENABLE_EMAIL_NOTIFICATIONS=true`).
5. **HandoverAgent (`lib/agents/handover-agent.ts`)**
   - Schedules pickup location & window from the finder's storage location, issues a 6-digit one-time code + QR (HMAC-hashed in `code_hash`, AES-256-GCM encrypted in `code_encrypted` for the claimant only), and marks both items `resolved` when the finder confirms the code.
6. **Orchestrator (`lib/agents/orchestrator.ts`)**
   - Drives `item_created → intake → embed → match → notify` and records every agent step in `agent_events`.

---

## Match Scoring Formula

$$\text{Score} = 0.40 \times \text{Semantic} + 0.25 \times \text{Attributes} + 0.20 \times \text{Location} + 0.15 \times \text{Time}$$

- **Semantic (40%)**: Cosine similarity from `pgvector` `text-embedding-004` (768 dims), or token Jaccard overlap fallback.
- **Attributes (25%)**: Agreement on `category`, `primary_color`/`secondary_colors`, `brand`/`model` (with explicit conflict penalty for mismatched brands such as Sony vs Samsung), and `text_on_item`/`distinctive_features`.
- **Location (20%)**: Haversine distance between pins + campus zone match.
- **Time (15%)**: Enforces `found_at` after `lost_at` (2h clock-skew grace) with smooth decay as the time gap widens.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `NEXT_PUBLIC_APP_URL`, and `HANDOVER_SECRET`.
3. **Apply Supabase SQL Migration**:
   - Run `supabase/migrations/001_init_refind.sql` in your Supabase SQL Editor.
4. **Seed Demo Data**:
   ```bash
   npm run seed
   ```
   Or visit `/demo` in the app and click **Reset & Seed 30 Demo Items**.
5. **Run locally**:
   ```bash
   npm run dev
   ```

---

## 2-Minute Demo Script & Judge Credentials

After seeding (`npm run seed` or `/demo`):
- **Lost Owner**: `alex.owner@refind.demo` / `ReFindDemoOwner2026!`
- **Finder**: `sam.finder@refind.demo` / `ReFindDemoFinder2026!`
- **Admin**: `admin@refind.demo` / `ReFindDemoAdmin2026!`

1. **Public Semantic Search (`/browse`)** *(20s)*: Search `"black leather wallet"` and show that `hidden_details` and `current_storage_location` remain hidden.
2. **Intake & Matching (`/report/lost` or `/dashboard`)** *(30s)*: Sign in as Demo Owner (1-click on `/demo`), inspect the matched **iPhone 15 Pro** or **Black Leather Bifold Wallet** score gauge + 4-part breakdown + Gemini explanation. Also inspect the **Sony vs Samsung** near-miss pair to show brand-conflict discrimination.
3. **Zero-Leak Verification (`/claim/[matchId]`)** *(30s)*: Click **Claim & Verify Ownership**, answer the 3 AI questions (e.g. `golden retriever puppy`), and pass verification.
4. **Handover QR + Realtime Chat + Admin Timeline (`/handover/[matchId]`, `/admin`)** *(40s)*: Show the claimant's 6-digit code & QR, send a real-time chat message, sign in as Demo Finder to enter the 6-digit code and mark the case **Resolved**, then open `/admin` to view the full **Agent Activity** timeline.

