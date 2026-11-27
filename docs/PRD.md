# Knot — Product Requirements Document (PRD)

> **Source:** Reconciled from `knot-board-export.csv` (KAN-3 to KAN-96 / KNOT-001 to KNOT-089)  
> **Target Stack:** Expo SDK 58 (`~58.0.26`), Expo Router (`~58.0.32`), `@expo/ui` (`~58.0.29`), React Native `0.88.1`, React `19.3.0`, TypeScript `~6.0.3`, Supabase (Postgres + RLS + Auth + Realtime + Storage + Edge Functions), Claude API  
> **Platform Scope:** Android & iOS (Universal Expo app; Web optional/secondary)

---

## 1. Product Vision & Core Loop

**Knot** is a private, two-person relationship space that combines daily emotional connection, shared life logistics (calendar, finance, LDR), privacy-first health & cycle tracking, structured conflict repair, and **Bond**—a living visual world (home, pet, and tree) whose mood and growth reflect how the couple shows up for each other.

### Architectural Decisions & Replacements
1. **UI System (`@expo/ui` replacing Gluestack v5 + NativeWind v5):** Standardize on `@expo/ui` universal primitives (`Host`, `Column`, `Row`, `Text`, `Button`, `ScrollView`, `Switch`, `Slider`, `Checkbox`, `BottomSheet`, `Collapsible`, `FieldGroup`, `Icon`, `List`, `ListItem`, `Picker`, `RNHostView`, `Spacer`, `State`, `TextInput`) plus `@expo/ui/community/*` pickers and `NativeTabs` (`expo-router/native-tabs`). No NativeWind v5 or `lightningcss` pinning is needed. Custom illustrations (Bond house/tree SVGs, Lottie pet animations, Reanimated reveals) sit inside `RNHostView` or wrap `@expo/ui` `<Host>` islands.
2. **Health Permissions Reconciliation (`KAN-83..88` vs `KAN-89..96`):** Unified into a single canonical **17-section, 4-level (`0–3`) permission + dual-contributor model** (details in Section 3.9).
3. **Currency & Localization:** Default currency is `INR` per board spec, stored with ISO currency code (`currency_code` on `couples`) so multi-currency expansion requires no schema rewrite.

---

## 2. Release Phasing Overview

| Phase | Focus | Epics | Ticket Range |
|---|---|---|---|
| **Phase 1: Core MVP** | Auth, Couple Linking, Navigation, Daily Questions, Private/Shared Journal, Shared Calendar | Core, Daily Connection, Journal (core), Calendar (core) | `KNOT-001..012`, `016..017`, `021..022` |
| **Phase 2: Living World & Life Hub** | **Bond World (Priority)**, Finance, Conflict Resolution, Spark & Romance, LDR Toolkit, Health Data + Permissions, Cycle Tracker, Remaining Journal/Calendar/Connect features | Bond, Finance, Conflict, Spark, LDR, Health, Cycle, plus Phase 2 Journal/Calendar/Connect | `KNOT-013..014`, `018..020`, `023..024`, `026..029`, `031..040`, `042..043`, `045..049`, `051b`, `052..056`, `063..078`, `081..089` |
| **Phase 3: Intelligence & Depth** | AI Relationship Coach, Conflict Pattern Detection, RAG Health Chat, Appointment Prep, Health Gap Analysis, Bond LDR Variant & Seasons, Vital Signs | AI Coach, Health AI, Bond Polish | `KNOT-044`, `051b`, `059..062`, `077..078` |

---

## 3. Complete Feature Requirements (All Epics & Tickets)

### 3.1 Epic: Core & Authentication (`KAN-4` | `KNOT-001` → `KNOT-009`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-001` | **Expo Scaffold & Structure** | Expo SDK 58 + Expo Router (`src/app/`) + `@expo/ui` + Supabase + Zustand + TanStack Query + Reanimated 4. Full folder structure (`src/app`, `src/components`, `src/features`, `src/lib`, `src/hooks`, `src/types`). Boots cleanly on Android & iOS. |
| `KNOT-002` | **Supabase Setup & Schema** | Create Supabase project, execute consolidated schema (`knot-schema.sql`), enable RLS on all tables, create storage buckets (`avatars`, `journal-media`, `receipts`, `health-records`), install profile auto-create trigger on signup, enable Realtime on interactive tables, generate `src/types/database.types.ts`. |
| `KNOT-003` | **Auth Screens** | Register (email + password), Login, Forgot Password email flow built with `@expo/ui`. Session persisted via `expo-secure-store`. Root `src/app/_layout.tsx` auth listener redirects unauthenticated users to `/(auth)/welcome`. Profile row auto-created on signup. |
| `KNOT-004` | **Partner Linking — Invite Code** | Edge function generates single-use 6-char alphanumeric invite code with 48h expiry. Share sheet + copy action. Redeeming creates `couples` + `couple_members` rows, seeds default categories & health permissions (`KNOT-081`), and redirects both partners to Home. |
| `KNOT-005` | **Partner Linking — QR Code** | Render QR encoding `knot://link?code=XXXXXX` (using `react-native-qrcode-svg`). Partner scans via `expo-camera`; Expo Router handles deep link and auto-fills invite code. |
| `KNOT-006` | **Partner Linking — SMS** | Edge function sends SMS via Twilio containing deep link. Rate-limited to **3/hour** per user. Deep link pre-fills code; fallback link opens Play Store / App Store if not installed. |
| `KNOT-007` | **Profile Setup** | Post-auth onboarding: display name, avatar upload (`expo-image-picker` → `avatars` bucket), auto-detected timezone with manual override. |
| `KNOT-008` | **Push Notifications** | Request permission on first login (`expo-notifications`), store token in `profiles.push_token`, configure Android notification channel, build `send-push` edge function. Tapping a notification deep-links to the relevant screen. |
| `KNOT-009` | **Bottom Tab Navigator** | 5 tabs via Expo Router `NativeTabs` / custom tab bar: **Home** (flame), **Connect** (chat bubbles), **Journal** (book), **Calendar** (grid), **More** (dots). Active state in rose, inactive muted, unread badge support (love notes, suggestions, notifications), safe-area inset respected. |

---

### 3.2 Epic: Daily Connection (`KAN-14` | `KNOT-010` → `KNOT-015`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-010` | **Question Bank Seed** | 100 curated questions in `questions` table balanced across 6 categories (`deep`, `fun`, `dream`, `intimacy`, `conflict`, `ldr`) and 3 difficulty levels (`light`, `medium`, `deep`). |
| `KNOT-011` | **Daily Question CRON** | Scheduled edge function at **00:05 UTC** daily. Picks random unused question per couple, inserts `daily_questions` row, sends push to both partners. Idempotent on re-run; resets pool once all 100 are used. |
| `KNOT-012` | **Question Card + Locked Reveal** | Answer input shown until submitted. Partner's answer remains hidden (enforced server-side / RLS) until both submit. Supabase Realtime triggers Reanimated staggered spring reveal on completion. Supports post-reveal emoji reactions and increments couple streak. |
| `KNOT-013` | **Question History Feed** | Reverse-chronological scrollable list of past answered questions showing both answers. Category filter chips (`deep`, `fun`, `dream`, `intimacy`, `ldr`, `conflict`). Tap card to expand. |
| `KNOT-014` | **Streak Tracking + At-Risk Push** | Track daily streaks in `streaks` table. Flame icon + count on Home. At-risk push at **21:00** local/couple time if either partner hasn't answered. Resets if either partner misses a day. |
| `KNOT-015` | **Couple Quiz *(Gap Fill)*** | Referenced in `KAN-14` epic summary but missing from CSV tasks. *Proposed scope:* 5-question weekly "How well do you know me?" quiz with locked reveal and Bond score contribution. |

---

### 3.3 Epic: Journal & Memories (`KAN-18` | `KNOT-016` → `KNOT-020`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-016` | **Journal Feed (Private / Shared)** | List with Private / Shared segmented toggle (`@expo/ui`). Private shows only author's entries (`is_private = true`, strictly enforced by RLS so partner gets 0 rows). Shared shows published entries for both partners. Dedicated empty states per mode. |
| `KNOT-017` | **Write Journal Entry** | Title, body, required mood selector chips, privacy switch (defaults to `is_private = true`). Publishing sets `is_private = false`, `published_at`, and sends push notification to partner. |
| `KNOT-018` | **Photo Attachments** | Attach up to **5 photos** per entry via `expo-image-picker`. Stored in `journal-media` bucket at `{couple_id}/{entry_id}/{filename}`. Thumbnails rendered in entry cards. |
| `KNOT-019` | **Memory Scrapbook** | Photo timeline grid of all shared journal photos grouped by month. Tap for full-screen view with caption + linked entry; long-press to edit caption; oldest/newest sort toggle. |
| `KNOT-020` | **Relationship Milestones** | Presets (first date, first I love you, first trip, engaged, moved in, anniversary) + custom milestones (emoji + date). Anniversary auto-seeded from couple profile. Shown on memories timeline and shared calendar. |

---

### 3.4 Epic: Calendar & Date Planner (`KAN-19` | `KNOT-021` → `KNOT-025`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-021` | **Shared Monthly Calendar** | Monthly calendar grid (`react-native-calendars` or native calendar view). Colour-coded dots: **rose** (own), **lavender** (partner), **white/neutral** (shared). Date tap opens `@expo/ui` `BottomSheet` with day's events. Realtime sync within 3s. |
| `KNOT-022` | **Create / Edit / Delete Event** | Fields: title, date/time, all-day toggle, type (`event`, `date_night`, `anniversary`, `reminder`), location, notes, colour. Yearly recurrence for anniversaries. Realtime sync to partner. |
| `KNOT-023` | **Event Reminders** | Configurable push reminders (`15m`, `1h`, `1 day` before) sent to both partners via scheduled edge function + Expo Push. |
| `KNOT-024` | **Date Night Planner** | 50 seed date ideas. Filter by mood (`romantic`, `cozy`, `adventurous`, `fun`), budget (`free`, `low`, `medium`, `splurge`), duration, and `LDR-friendly` toggle. **Surprise Me** randomizer. Mark done with reflection note → feeds Bond score. |
| `KNOT-025` | **Calendar Gap *(Missing in CSV)*** | Referenced in `KAN-19` range (`021→025`), omitted from export. *Suggested scope:* ICS / Google & Apple device calendar export or shared weekly agenda digest. |

---

### 3.5 Epic: Finance Tracker (`KAN-20` | `KNOT-026` → `KNOT-030`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-026` | **Finance Dashboard** | Current month spend summary, net balance ("who owes who" computed via Postgres RPC), category breakdown bar, recent expenses list. Default currency: `INR` (configurable). |
| `KNOT-027` | **Quick Expense Entry** | Target **< 10 seconds** to log: large numeric keypad, description, category chips, who-paid avatar toggle, date picker, split type (`equal`, `custom`, `one_person`). |
| `KNOT-028` | **Categories & Monthly Budgets** | CRUD categories (name, emoji, colour, monthly budget). 9 default categories seeded on couple creation. Budget progress bars on dashboard. |
| `KNOT-029` | **Savings Goals** | Shared goals with target amount, target date, emoji, progress bar. Both partners can log contributions. Monthly summary edge function runs 1st of each month. |
| `KNOT-030` | **Finance Gap *(Missing in CSV)*** | Referenced in `KAN-20` range (`026→030`), omitted from export. *Suggested scope:* "Settle Up" flow (records settlement transfer, zeroes balance) + receipt photo attachment (`receipts` bucket created in `KNOT-002`!). |

---

### 3.6 Epic: Conflict Resolution (`KAN-21` | `KNOT-031` → `KNOT-034`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-031` | **Initiate Conflict Session** | Start with optional topic + choice of **Cooldown** or **Talk Now**. Push notification to partner. Creates `conflict_sessions` row. Immediately triggers Bond reaction (`KNOT-073`). |
| `KNOT-032` | **Cooldown Timer & Ready Check-in** | Live synchronized countdown (default **20 min**). **"Need more time"** extends by **+10 min**. Both partners must tap Ready before advancing to prompts. Realtime sync via `conflict_sessions`. |
| `KNOT-033` | **3-Step Guided Repair Prompts** | Independent completion with sentence starters for 3 steps: *(1) How I feel, (2) What I need, (3) My part*. Locked until both complete all 3 steps, followed by staggered reveal animation and collaborative resolution notes. |
| `KNOT-034` | **Resolution & History** | Mark resolved (`status = resolved`, `resolved_at`), triggers 24h Bond recovery. Session history list showing date, topic, status, and time-to-resolve. |

---

### 3.7 Epic: Spark & Romance (`KAN-22` | `KNOT-035` → `KNOT-037`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-035` | **Love Notes** | Compose text + optional photo. Immediate or scheduled delivery. Sender-only read receipt. Permanently archived. Push notification on delivery + heart animation on open. |
| `KNOT-036` | **Spark Challenges** | 30 seed challenges across 6 categories (`romance`, `gratitude`, `fun`, `adventure`, `intimacy`, `ldr`). States: `browse`, `in_progress`, `done`. Completion reflection note feeds Bond score. |
| `KNOT-037` | **Spark Hub & Private Wish List** | Hub screen with Send Love Note CTA, Active Challenge card, horizontal challenge row, and Private Wish List. Wish items remain hidden from partner until a **Sunday night** `match-wishes` edge function detects mutual matches. |

---

### 3.8 Epic: Long Distance Toolkit (`KAN-23` | `KNOT-038` → `KNOT-041`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-038/039` | **LDR Config & Live Countdown** | Setup partner timezones, next meetup date, and distance. Realtime ticking countdown (`days · hours · minutes · seconds`). Confetti + push at zero; prompts for next meetup date 3 days later. |
| `KNOT-040` | **Dual Clocks & Call Window** | Side-by-side clocks updating every minute. Highlights **Best Call Window** (overlap of `07:00–23:00` in both zones). Tap to convert any custom time between zones. |
| `KNOT-041` | **Care Package Prompt *(Gap Fill)*** | Referenced in `KAN-23` summary, missing from task rows. *Proposed scope:* Care package planner & surprise tracking prompts (hidden shipping status / delivery countdown + curated ideas). |

---

### 3.9 Epic: Health Data Module (`KAN-24` | `KNOT-042..051`, `KNOT-081..089`)

> **Canonical Reconciliation of `KAN-83..88` (Oct 7) and `KAN-89..96` (Oct 8):**  
> Both sets share ticket IDs (`KNOT-081..086`) with two models (12 sections/4 levels vs 17 sections/3 tiers). Knot uses the **17-section schema from Oct 8** combined with the **4-level visibility + suggestion capability (`0–3`) from Oct 7** so neither granular privacy nor contributor workflows are lost.

#### Core Health Records & Tools
| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-042` | **Document Upload & Encryption** | Upload `PDF`, `JPG`, `PNG`, `HEIC` to `health-records` bucket at `{user_id}/{category}/{filename}`. Edge function auto-processes (`pending → processed`): extracts text, summarizes via Claude API, detects language. Base RLS: owner-only unless shared. |
| `KNOT-043` | **AI-Structured Health Timeline** | Sections: **Current** (active meds, conditions, allergies), **Recent** (12 months), **History**, **Vaccinations**, **Vitals**. Shows date, category icon, AI summary, tap to view original. |
| `KNOT-044` | **AI Health Chat (RAG — Phase 3)** | Claude API + `pgvector` RAG strictly scoped to user's **own** documents. Mandatory source citations. Hardcoded guardrails: never diagnoses, always advises consulting a clinician. Per-session chat history. |
| `KNOT-045` | **3-Tier Quick Sharing Controls** | Fast toggles layered cleanly atop Section Permissions: *(1) Summary only* (active med names + allergies + today's appointments), *(2) Explicit per-document share* with optional expiry, *(3) Instant revoke* via RLS. **Default: nothing shared.** |
| `KNOT-046` | **Medication Tracker** | Name, dose, frequency, schedule times, start/end dates. Push reminders with **"Mark taken"** notification action. Adherence log. Auto-populates suggestions from uploaded prescriptions. |
| `KNOT-047` | **Vaccination Record** | Name, date, dose #, provider, lot #, next due date, certificate photo upload, PDF export. Shown in timeline Vaccinations section. |
| `KNOT-048` | **Appointment Tracker** | Provider name/type, date/time, location, notes, linked documents, optional sync to shared calendar, `1 day` + `1 hour` reminders, post-visit outcome notes. |
| `KNOT-049` | **Emergency Health QR** | Generates QR linking to a PIN-protected (4-digit PIN) server-rendered HTML edge function page (no app login required). Displays blood type, allergies, current meds, emergency contact, GP. Rate-limited **10 req / 15 min**. |
| `KNOT-050 / 051a` | **Health Gaps *(Missing in CSV)*** | Referenced in `KAN-24` range, omitted from export. *Suggested scope:* `KNOT-050` Allergy & Condition profile manager + `KNOT-051a` Family medical history / Insurance card vault. |
| `KNOT-051b` | **Vital Signs Log (Phase 3)** | Manual log for BP, glucose, weight, temperature, SpO2, heart rate (`vital_logs`). Trend charts per metric. AI flags outliers vs personal baseline. |

#### Canonical Health Permissions & Dual-Contributor Model (`KNOT-081` → `KNOT-089`)
- **4 Effective Levels:** `0 = Hidden` (partner sees 0 rows & section absent from UI), `1 = Locked` (section + item count + Suggest CTA only; 0 item rows returned), `2 = View-Only` (partner reads items, cannot suggest), `3 = Contributor` (partner reads items + can submit `+ Suggest` proposals).
- **Hard Safety Caps (enforced in DB constraints & Edge Functions, not just UI):**
  - **Tier A (`mental_health` & private sensitive sections):** Permanently `0 = Hidden`; cannot be elevated by UI or API.
  - **Sensitive Clinical (`lab_results`, `prescriptions`, `scans`):** Max level `2 = View-Only` (never `3 = Contributor`).
- **Default Seed on Couple Link (`seed_health_permissions()`):** `emergency: 3`; `allergies: 2`, `vaccinations: 2`; `medications: 1`, `appointments: 1`, `vital_signs: 1`, `dental: 1`, `vision: 1` (and remaining of 17 sections at `1` or `0` per clinical sensitivity); `lab_results / prescriptions / scans / mental_health: 0`.

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-081` | **Permissions Schema & RLS** | `health_section_permissions`, `health_item_permissions`, `health_suggestions` + `suggested_by` column on all health item tables. Bidirectional seeding via `seed_health_permissions()` on couple link. Partner JWT cannot query permission config tables or directly `INSERT` into health tables. |
| `KNOT-082` | **Permission-Aware RLS** | `get_health_item_permission()` SQL helper evaluates item override > section default. Partner `SELECT` allowed only when effective level `>= 2`. Tested with real partner JWT & third-party JWT. |
| `KNOT-083` | **Owner Permission Settings UI** | Lists all **17 sections** with current level badge & picker sheet, Tier A separation with explanation, per-section suggestions toggle, and **Restore Defaults** button. Syncs to partner via Realtime within 3s. |
| `KNOT-084` | **Per-Item Overrides** | Long-press any health item → `@expo/ui` `BottomSheet` showing section default + item override (`Open / Locked / Hidden` or `0–3`), plus Clear Override. Item card displays subtle eye/lock indicator. |
| `KNOT-085` | **Partner Health View** | Uses `resolveSectionVisibility()` / `resolveItemVisibility()`: Tier A absent, Locked shows count + padlock + Suggest, individually unlocked items show inside locked sections with `"Shared"` badge, Open shows details. |
| `KNOT-086` | **Partner Suggestion Form** | Dynamic section-aware form (medications, vaccinations, lab results, allergies, appointments, etc.) + optional note. Edge function validates level/eligibility server-side before saving `status = pending` and pushing to owner. |
| `KNOT-087` | **Owner Suggestion Review Queue** | Tab with pending badge count. Actions: **Approve** (creates item immediately, links `resulting_item_id`), **Edit & Approve** (`edited_approved`), **Reject** (optional note), **Ask Partner** mini-thread. **48h re-notification** if unreviewed. Prevents approval if section was downgraded. |
| `KNOT-088` | **Suggestion Attribution** | Approved partner-suggested items display `"Suggested by <Partner> · Approved by you"` under title (owner-added shows no attribution). |
| `KNOT-089` | **Partner Suggestion History Tab** | Shows partner's submitted suggestions (`Pending / Approved / Rejected`, date, owner's rejection note if any) without exposing owner's full profile. |

---

### 3.10 Epic: Cycle Tracker (`KAN-25` | `KNOT-052` → `KNOT-058`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-052` | **Period Log & Predictions** | Log start/end dates, compute average cycle length, predict next period, ovulation date, fertile window. Confidence indicator (`estimated`, `predicted`, `high-confidence`). |
| `KNOT-053` | **Daily Symptom Log** | **< 30s** emoji entry: flow intensity, mood multi-select, physical symptom chips, energy slider `1–5`, optional notes → `cycle_logs`. |
| `KNOT-054/055` | **Phase Display & Partner Card** | Current phase card (`menstrual`, `follicular`, `ovulation`, `luteal`), day in phase, characteristics, self-care tip. Partner awareness card on partner's Home screen shows phase + energy + support tip **only if sharing enabled** (defaults **OFF**; fertility sharing is a separate opt-in). |
| `KNOT-056` | **Cycle Calendar Integration** | Rose dots on shared calendar for period days; ovulation window shown only if fertility opt-in enabled. Respects all 3 consent tiers in `cycle_settings`. |
| `KNOT-057 / 058` | **Cycle Gaps *(Missing in CSV)*** | Referenced in `KAN-25` range (`052→058`), omitted from export. *Suggested scope:* `KNOT-057` Cycle Insights & Irregularity Trends + `KNOT-058` Period/Symptom Reminder Notifications. |

---

### 3.11 Epic: Bond — Living Relationship World ⭐ PRIORITY (`KAN-26` | `KNOT-063` → `KNOT-080`)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-063` | **Bond DB Schema & RLS** | `bond_worlds`, `bond_score_history`, `pet_interactions`, `bond_onboarding` tables with couple-scoped RLS indexed by `couple_id`. |
| `KNOT-064` | **Daily Bond Score CRON** | Runs **00:30 UTC** (after `KNOT-011`). Weighted score `0–100` from **8 signals**: questions answered, streak, love notes, conflict resolved/abandoned, date completed, journal shared, challenge completed, positive mood. Updates `bond_score_history` + `pet_mood`; sends push if `< 40`. |
| `KNOT-065` | **Onboarding: Pet Selection** | 4-pet grid post-couple-link. Supabase Realtime channel displays partner's live selection; both must tap the same pet to proceed; animated agreement confirmation. |
| `KNOT-066` | **Onboarding: Pet Naming** | Character-by-character Realtime broadcast of name typing; both partners must confirm; triggers world reveal animation. |
| `KNOT-067` | **Home Screen Bond Widget** | Top of Home screen above Daily Question. Composite scene: House SVG + Tree SVG + Lottie pet animation + pet name/mood caption. Refreshes every 5 min; tap opens full Bond screen. |
| `KNOT-068` | **Bond Full-Screen View** | Full animated scene, pet caption, tree stage label, "This week" 8-signal checklist, pet interaction buttons, rename pet option. |
| `KNOT-069` | **Pet Direct Interactions** | 5 actions (`feed`, `cuddle`, `play`, `sleep`, `bathe`), limited to **1/day per partner** per action. Partner's action visible; immediate mood boost. 20:00 reminder push if neither partner fed the pet. |
| `KNOT-070` | **Pet Mood Lottie Animations** | 7 moods (`happy`, `content`, `sleepy`, `sad`, `worried`, `unwell`, `excited`), starting with Cat in `assets/animations/`. Smooth looping, routed by `pet_type + pet_mood` map. |
| `KNOT-071` | **House SVG (5 Health States)** | `high` (warm light, flowers), `medium` (normal), `low` (dim, wilted), `crisis` (dark, rain), `stormy` (cracked window) + `HOME_BG` shift. Smooth state transitions across all screen sizes. |
| `KNOT-072` | **Tree SVG (7 Stages × 3 Variants)** | 7 stages (`seed`, `sprout`, `sapling`, `young`, `flowering`, `full`, `ancient`) × 3 health variants (`lush`, `normal`, `bare`). Advances on usage milestones; bare if score low 7+ days; push on stage-up. |
| `KNOT-073` | **Conflict → Bond Realtime Impact** | Within **30s** of conflict initiation: `pet_mood → worried`, `health_score` drops `-15`, house dims. Resolution triggers **24h gradual recovery**. Abandoned conflict (48h no progress) sustains penalty. |
| `KNOT-074` | **Bond Gap *(Missing in CSV)*** | Omitted from export. *Likely scope:* Bond Onboarding / World Milestone Celebrations or Customization (accessories/themes). |
| `KNOT-075` | **"This Week" Progress View** | Warm checklist of the 8 signals (tick/untick, refreshes daily). **Never shows raw numerical bond score to users.** |
| `KNOT-076` | **Bond Notifications** | 6 warm, character-driven notifications (pet attention at 21:00, health < 50%, recovery > 70%, conflict resolved, tree stage up, pet birthday). **Max 1 Bond push per day.** |
| `KNOT-077/078` | **LDR Variant & Seasons (Phase 3)** | LDR visual: two windows (rose + lavender), bridge, pet at window, garden countdown sign, meetup day reunion with second pet + confetti. Seasonal overlays by calendar month (snow / cherry blossom / summer / autumn). |
| `KNOT-079 / 080` | **Bond Gaps *(Missing in CSV)*** | Referenced in `KAN-26` range (`063→080`), omitted from export. *Suggested scope:* Additional pet species (dog, fox, bunny) & Bond history / memory album. |

---

### 3.12 Epic: AI Coach (`KAN-27` | `KNOT-059` → `KNOT-062` — Phase 3)

| ID | Feature | Key Requirements & Acceptance Criteria |
|---|---|---|
| `KNOT-059` | **AI Relationship Coach** | Claude API chat with injected couple context (names, time together, recent answers, streak, upcoming events, active challenge, conflict count, shared cycle phase). Open-ended chat + weekly check-in prompt. Hardcoded safety guardrails (non-clinical, non-judgmental, escalation resources for harm/abuse). |
| `KNOT-060` | **Conflict Pattern Detection** | Weekly edge function inspects conflict topics/responses after 3+ sessions. Surfaces warm insight cards with actionable suggestions + dismiss option. |
| `KNOT-061` | **Appointment Prep Generator** | Generates structured doctor-visit brief from health records (relevant history, active meds, concerns, suggested questions) tailored by appointment type. Copy, send as love note, or export PDF. |
| `KNOT-062` | **Health Gap Analysis** | Reviews health timeline against WHO preventive guidelines by age; flags missing screenings, outdated vaccines, incomplete allergies, or overdue blood work with dismiss + action shortcut. |

---

## 4. Critical Gaps & Recommendations Worthy of Attention

1. **Couple Unlinking, Breakup & Account Deletion (Must-Have for App Stores):** Neither Apple App Store nor Google Play will approve an account-based app without an in-app **Delete Account & Erase Data** flow. Define exact behavior for unlinking:
   - Private journal entries, private health records, and cycle logs remain strictly owned/deleted by the individual user.
   - Shared items (shared journal entries, memories, calendar events, finance ledger) either snapshot-archive as read-only or purge upon mutual/single deletion.
   - Bond world archives or freezes cleanly.
2. **Privacy, Medical & AI Safety Guardrails:**
   - Health & Cycle data constitute sensitive health information. Require explicit opt-in consent screens, biometric/PIN app-lock option (especially for Health & Private Journal), and clear non-diagnostic medical disclaimers on `KNOT-044`, `KNOT-059`, and `KNOT-062`.
   - Never inject private journal entries (`is_private = true`), unshared cycle logs, or hidden health sections into the shared AI Relationship Coach (`KNOT-059`) context!
3. **Emergency QR Security (`KNOT-049`):** Ensure the QR URL uses an opaque, revocable high-entropy token (not sequential ID or `user_id`), enforces `10 req / 15 min` IP+token rate limiting, locks out or exponentially backs off after repeated failed 4-digit PIN attempts, and lets the user regenerate/revoke the QR anytime.
4. **Timezone & CRON Edge Cases:**
   - Daily Question (`00:05 UTC`) and Bond Score (`00:30 UTC`) run in UTC, while "at-risk" pushes (`21:00`) and pet feeding pushes (`20:00`) are user-facing evening nudges. Store IANA timezone on `profiles` (`KNOT-007`) and evaluate local-time windows hourly in CRON, especially for LDR couples across different timezones.
5. **Development Build Requirement (No Expo Go for Full App):** Features like `expo-notifications` (push), `expo-camera` (QR scan), and `lottie-react-native` require a custom Development Build (`eas build --profile development` or `npx expo run:android|ios`), not Expo Go.
6. **11 Missing Ticket IDs & Junk Row:** Reconcile `KNOT-015`, `025`, `030`, `041`, `050`, `051a`, `057`, `058`, `074`, `079`, `080` in Jira and delete placeholder `KAN-3` (`Subtask 2.1`) before Sprint 1 kicks off.
