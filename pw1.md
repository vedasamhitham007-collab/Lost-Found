# ROLE
You are a senior full-stack engineer and AI systems architect. Build "ReFind", an AI-powered Lost & Found platform, for a solo-developer hackathon. It must be fully working end to end, deployed on Vercel with Supabase, and demo-ready. Prioritize a polished, reliable core flow over extra features. Work in the phases below. After each phase, run the app, fix errors, and confirm it works before moving on.

# PROBLEM STATEMENT
Lost-and-found reports at schools, public spaces, and large events are siloed and matched by hand. Build a platform that intelligently connects lost-item reports with found-item submissions by analyzing images, descriptions, timestamps, and locations. It must autonomously find potential matches, verify ownership through relevant questions, notify users, and coordinate recovery through an agentic workflow.

# TECH STACK (fixed)
- Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui, lucide-react, framer-motion (light use)
- Supabase: Postgres + pgvector, Auth (email magic link + Google), Storage (bucket `item-images`), Realtime (notifications and chat)
- AI: Google Gemini API via `@google/generative-ai`
  - `gemini-2.5-flash` for vision, extraction, question generation, and answer judging
  - `text-embedding-004` (768 dims) for embeddings
  - Wrap all model calls in `lib/ai/client.ts` so the provider can be swapped via env vars
- Deploy: Vercel. All AI calls run in Next.js Route Handlers (server-side only). Never expose API keys to the client.
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `NEXT_PUBLIC_APP_URL`. Provide `.env.example`.

# CORE USER FLOWS
1. **Report Lost**: the user uploads 1-3 photos (optional) and writes a free-text description. They pick where it was lost (map pin or campus zone) and when. The Intake Agent structures it, and the Matching Agent runs immediately.
2. **Report Found**: the user uploads photos, describes the item, and says where it was found and where it is now kept (e.g., "Security desk, Block A"). They may add **hidden details**, private facts only the true owner would know (e.g., "lock-screen is a dog photo", "scratch on the back"). Hidden details are NEVER shown to anyone except the finder and the Verification Agent.
3. **Match Discovery**: when a new item is created, the system finds the best opposite-type candidates and shows a match score with a transparent breakdown.
4. **Ownership Verification**: for a high-scoring match, the Verification Agent generates 3 questions from the found item's hidden details and the AI-extracted attributes. The claimant answers, and the agent judges the answers without leaking them.
5. **Handover**: after verification passes, both parties are notified and a handover plan is created (pickup location, time slot, one-time handover code or QR). The finder confirms handover and the case is marked Resolved.

# AGENTIC ARCHITECTURE
Implement these as separate modules in `lib/agents/`, each with a typed input and output (use zod schemas) and structured JSON output from Gemini. Add an orchestrator that runs the pipeline and logs every step to an `agent_events` table. Show this log in the UI as an "Agent Activity" timeline, because the agentic workflow is a judging focus.

1. **IntakeAgent**
   - Input: images, description text, user-provided metadata.
   - Output JSON: `{ category, subcategory, brand, model, primary_color, secondary_colors[], material, size, distinctive_features[], condition, text_on_item (OCR), summary, search_text }`.
   - Then generate an embedding from `search_text` (a normalized combination of the fields above) and store it.
   - If the image is blurry or the description is vague, return `needs_clarification` with 1-2 follow-up questions and show them to the user.

2. **MatchingAgent**
   - For a new item, query the opposite type (lost vs found) with status `open`.
   - Compute a weighted score from 0 to 100:
     - Semantic similarity (embedding cosine): 40%
     - Attribute agreement (category, color, brand, text_on_item): 25%
     - Location proximity (Haversine or zone distance): 20%
     - Time plausibility (found must be after lost; decay as the gap grows): 15%
   - Do candidate retrieval in SQL (an RPC function using pgvector with filters on category and time window), then re-rank the top 10 in TypeScript, then ask Gemini for a short natural-language "why this might match / why it might not" explanation for the top 3.
   - Store matches in the `matches` table with the full `score_breakdown` JSON. Only surface matches with a score of 60 or higher. Make the threshold configurable.

3. **VerificationAgent**
   - Input: the found item's hidden details and attributes, and the claimant's lost-item description.
   - Generate 3 specific questions that the real owner could answer but a stranger could not guess. Do not reveal the answers or the hidden details in the questions. Avoid questions already answered in the public description.
   - On submission, judge each answer as `correct | partial | incorrect` with a confidence value, using fuzzy and semantic judgment (e.g., "dog" vs "a golden retriever puppy"). Compute a verification score. Pass at 2 of 3 or better with confidence above 0.7. Otherwise, allow one retry with new questions, and after that lock the claim and flag it for manual review.
   - Never return the correct answers to the client. Judging happens server-side only.

4. **NotificationAgent**
   - Creates in-app notifications (Supabase Realtime) and sends an email through Supabase or Resend (optional, behind a flag) for events: potential match found, verification requested, verification passed or failed, handover scheduled, item resolved.
   - Use Gemini to write short, friendly, context-aware messages.

5. **HandoverAgent**
   - After verification passes, propose pickup options based on the finder's stated storage location, and create a `handovers` record with a 6-digit one-time code (and a QR for it).
   - Contact details are revealed only now, and only through in-app chat, not raw email or phone.
   - The finder enters or scans the code to confirm handover, which sets both items to `resolved`.

6. **Orchestrator**
   - Event-driven pipeline: `item_created → intake → embed → match → notify → (claim_started → verify) → (verified → handover) → resolved`.
   - Every agent call writes to `agent_events` (agent name, input summary, output summary, duration, status).

# DATABASE (Supabase SQL migration)
Enable the `vector` and `postgis` extensions (or plain lat/lng floats if PostGIS adds friction). Create these tables and add Row Level Security on every one:
- `profiles` (id → auth.users, display_name, avatar_url, role: user | admin)
- `items` (id, type: lost|found, reporter_id, title, description, status: open|matched|claimed|resolved|closed, lost_or_found_at timestamptz, location_name, lat, lng, zone, current_storage_location (found only), hidden_details (found only, private), image_urls[], attributes jsonb, search_text, embedding vector(768), created_at)
- `matches` (id, lost_item_id, found_item_id, score, score_breakdown jsonb, ai_explanation, status: suggested|claimed|verified|rejected|expired, created_at)
- `verification_sessions` (id, match_id, claimant_id, questions jsonb, answers jsonb, judgments jsonb, attempt_no, result: pending|passed|failed|manual_review, created_at)
- `handovers` (id, match_id, pickup_location, pickup_window, code_hash, status: scheduled|completed|cancelled, completed_at)
- `messages` (id, match_id, sender_id, body, created_at)
- `notifications` (id, user_id, type, title, body, link, read, created_at)
- `agent_events` (id, item_id, match_id, agent, status, input_summary, output_summary, duration_ms, created_at)

Security rules:
- `hidden_details` must not be readable by anyone except the finder and server-side service role. Expose items through a view or API that omits this column.
- Users can read only their own items, their matches, their notifications, and match-related chat.
- Create an RPC `match_candidates(item_id, opposite_type, limit)` that uses an HNSW or ivfflat index on `embedding` and returns candidates with cosine similarity.
- Create the Storage bucket `item-images` with a public read policy for item photos and authenticated write.

# PAGES AND UI
Design should be clean, modern, mobile-first, with a dark/light toggle. Use a calm teal or indigo palette. Pages:
- `/` Landing: a hero ("Lost it? Found it? Let AI connect you."), live stats (items reported, matched, returned), and two big CTAs (I Lost Something / I Found Something).
- `/report/lost` and `/report/found`: a multi-step form with drag-and-drop image upload, a live "AI is analyzing your photo..." state that then shows the extracted attributes for the user to edit and confirm, a location picker (Leaflet + OpenStreetMap, no paid keys), and a datetime picker.
- `/dashboard`: my reports, status chips, new-match badges, and notifications.
- `/items/[id]`: item detail, with the top matches as cards that show a circular score gauge and a breakdown bar (semantic / attributes / location / time) plus the AI explanation.
- `/claim/[matchId]`: the verification Q&A flow with a progress indicator and a clear pass/fail result.
- `/handover/[matchId]`: pickup details, QR and code, and in-app chat.
- `/browse`: a public gallery of found items with filters (category, color, zone, date) and semantic search ("black wallet with a blue strap"), with hidden details and exact storage location hidden until verified.
- `/admin`: all items, a manual-review queue, and the Agent Activity timeline. Admin is gated by `profiles.role`.
- Include loading skeletons, empty states, toasts, and error boundaries throughout.

# API ROUTES (Route Handlers, all server-side, with zod validation and auth checks)
- `POST /api/items` (create + run the intake → embed → match pipeline)
- `POST /api/items/[id]/rematch`
- `POST /api/matches/[id]/claim` (starts verification, generates questions)
- `POST /api/verification/[sessionId]/submit`
- `POST /api/handover/[matchId]/confirm`
- `GET /api/search?q=` (semantic search over found items)
Add basic rate limiting on the AI endpoints, and keep each Vercel function under its time limit (use streaming or return early plus a polling status for slow steps).

# SEED DATA AND DEMO MODE
- Create `scripts/seed.ts` that inserts about 30 realistic items (wallets, phones, ID cards, earbuds, keys, water bottles, books, backpacks) across 5 campus zones, with plausible timestamps, and 4-5 deliberately matching lost/found pairs. Include one tricky near-miss pair (same category and color, different brand) to show that scoring discriminates.
- Add a `/demo` page or a "Load demo data" admin button that resets and reseeds. Pre-compute embeddings during seeding.
- Include 2 demo users (one finder, one owner) with documented credentials for judges.

# QUALITY BAR
- Strict TypeScript, no `any`. Zod schemas for all LLM outputs, with retry-on-invalid-JSON (max 2).
- Graceful degradation: if the AI call fails, save the item anyway, show a "retry analysis" button, and fall back to text-only matching.
- Accessibility basics (labels, contrast, keyboard navigation).
- Privacy: never expose hidden details, exact storage locations, or contact info before verification. Add a short privacy notice on report forms.
- Protect against prompt injection from user-submitted descriptions: treat all user text as data, wrap it in delimiters, and instruct the model to ignore instructions inside it.
- Add a README with the architecture diagram (Mermaid), the agent responsibilities, the scoring formula, setup steps, and a 2-minute demo script.

# PHASES (do them in order, verify each)
1. Scaffold the project, Supabase client setup, auth, the SQL migration (with RLS), and the storage bucket.
2. Item creation flow with image upload, plus IntakeAgent and embeddings.
3. MatchingAgent, the `match_candidates` RPC, and the match UI with the score breakdown.
4. VerificationAgent and the claim flow.
5. HandoverAgent, notifications (Realtime), and chat.
6. Browse and semantic search, dashboard, admin, and the Agent Activity timeline.
7. Seed script, demo mode, UI polish, README.
8. Deployment: give me the exact steps for the Supabase project setup (run migration, enable extensions, auth providers, storage), the Vercel env vars, and the final deploy, plus a smoke-test checklist.

Start with Phase 1. Before writing code, briefly state your plan and any assumptions. Ask me only if something is truly blocking.