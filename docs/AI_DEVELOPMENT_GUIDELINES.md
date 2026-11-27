# Knot — Guidelines for AI-Assisted Development

These guidelines govern how humans and AI coding agents collaborate on **Knot** (`Expo SDK 58`, `@expo/ui`, `Expo Router`, `TypeScript`, `Supabase`).

---

## 1. Non-Negotiable Ground Rules

1. **Read Live Docs, Never Guess Expo APIs:**
   - Always check `package.json` (`expo ~58.0.26`, `@expo/ui ~58.0.29`, `expo-router ~58.0.32`).
   - Before writing code with any Expo or `@expo/ui` API, verify against `https://docs.expo.dev/versions/v58.0.0/` or `https://docs.expo.dev/llms.txt` (or inspect `node_modules/<pkg>/build/*.d.ts`).
2. **Use `@expo/ui` First — No Gluestack / NativeWind:**
   - Do **not** install Gluestack UI, NativeWind, or `lightningcss`.
   - Use `@expo/ui` universal components (`Host`, `Column`, `Row`, `Text`, `Button`, `ScrollView`, `Switch`, `Slider`, `Checkbox`, `BottomSheet`, `Collapsible`, `FieldGroup`, `Icon`, `List`, `ListItem`, `Picker`, `Spacer`, `TextInput`) and `@expo/ui/community/*` for standard forms, lists, toggles, and sheets.
   - **No Emojis — SVG Only:** Never render raw Unicode emojis anywhere in Knot UI, seeds, or native Android/iOS widgets. Use vector SVG icons (`src/components/KnotIcon.tsx` backed by `react-native-svg`), vector Bond illustrations (`BondHouseSvg`, `BondTreeSvg`, `BondPetSvg`), and Android XML VectorDrawables (`@drawable/ic_*`) in widgets.
   - Wrap `@expo/ui` trees in `<Host>`. When embedding custom React Native views (SVG Bond illustrations, Lottie animations, custom Reanimated cards) inside an `@expo/ui` tree—or vice versa—use `RNHostView` cleanly at the boundary rather than mixing layout systems randomly.
   - Use `@expo/ui/swift-ui` or `@expo/ui/jetpack-compose` only inside `.ios.tsx` / `.android.tsx` platform files when native parity requires OS-specific modifiers.
3. **Install Packages Only via Expo CLI:**
   - Always use `npx expo install <pkg>` (repo uses `package-lock.json`, not Bun/pnpm).
   - Never edit `ios/` or `android/` manually if absent (Continuous Native Generation); configure native permissions, schemes (`knot://`), and plugins in `app.json`.

---

## 2. Architecture & Folder Discipline

- **`src/app/` is routes-only:** Only screens and `_layout.tsx` navigators live in `src/app/`. Never place components, hooks, Supabase queries, or business logic inside `src/app/`.
- **Feature-first organization outside `src/app/`:**
  - `src/features/<module>/` (e.g., `auth`, `bond`, `connect`, `journal`, `calendar`, `finance`, `conflict`, `spark`, `ldr`, `health`, `cycle`, `ai-coach`) containing `components/`, `hooks/`, `api/`, `schemas/`, `types.ts`.
  - `src/components/` for shared UI wrappers (`app-tabs.tsx`, themed wrappers, empty states, error boundaries).
  - `src/lib/` for singletons & pure utilities (`supabase.ts`, `queryClient.ts`, `healthPermissions.ts`, `bondScore.ts`).
  - `src/types/database.types.ts` generated directly from Supabase schema—never hand-rolled duplicates.
- **State Separation:**
  - **Server & Realtime state:** TanStack Query + Supabase Realtime subscriptions (invalidate or patch query caches on events).
  - **Client UI / ephemeral state:** Zustand (drafts, onboarding progress, UI filters). Never duplicate Supabase source-of-truth rows permanently in Zustand.

---

## 3. Security, Privacy & Data Boundaries (Critical for Knot)

1. **RLS Is the Security Boundary — Never the UI:**
   - Every table must have Row-Level Security enabled before any client code reads/writes it.
   - **Never** rely on client filtering for privacy (`is_private = true` journals, hidden Health sections, unshared Cycle logs, locked Daily Question answers, unrevealed Conflict repair prompts, unmatched Wish List items).
   - Every RLS policy for sensitive features **must** be tested with three real JWTs: **Owner JWT**, **Partner JWT**, and **Unrelated Third-Party JWT**.
2. **Server-Side Guards on Mutations:**
   - Partner health suggestions (`KNOT-086`), invite code redemption (`KNOT-004`), SMS rate limiting (`KNOT-006`), and emergency QR rate limiting/PIN verification (`KNOT-049`) must execute and validate inside Supabase Edge Functions / Postgres RPCs, never purely in React Native code.
3. **AI Context Isolation:**
   - Never send `is_private = true` journal entries, Tier A (`mental_health`) or hidden health items, or unshared cycle logs into shared AI Coach prompts (`KNOT-059`).
   - `KNOT-044` (RAG Health Chat) must filter `pgvector` similarity queries strictly by `auth.uid()` (`user_id`), require source citations, and enforce non-diagnostic system guardrails.
4. **No Secrets in Client Bundles:**
   - Only `EXPO_PUBLIC_*` non-secret keys (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`) belong in client code. Claude API keys, Twilio credentials, and service-role keys live strictly in Supabase Edge Function secrets.

---

## 4. AI Prompting & Workflow Rules for Developers

### Standard Prompt Structure for Every Ticket
When asking an AI assistant to implement a Knot ticket (`KNOT-XXX`), always supply:
1. **Ticket ID & Acceptance Criteria** from `docs/PRD.md`.
2. **Exact Boundary:** Which files/folders it may touch (e.g., `src/features/conflict/*` + `src/app/(tabs)/connect/*` + `supabase/functions/conflict-*`).
3. **Data & RLS Contract:** Which Supabase tables/RPCs are involved and what Partner vs Owner sees.
4. **UI Constraint:** "`@expo/ui` universal primitives; no Gluestack/NativeWind."

### Mandatory AI Agent Workflow
1. **Plan before multi-file edits:** For any feature touching DB + Edge Function + UI, write a short plan (schema/RLS → API/hooks → `@expo/ui` screen → verification) and confirm before coding.
2. **Small, vertical slices:** Complete one ticket end-to-end (including loading, empty, error, and Realtime states) rather than scaffolding 10 half-built screens.
3. **One source of truth for types & logic:** Put visibility resolution (`resolveSectionVisibility`, `resolveItemVisibility`), Bond score weights, and cycle phase math in pure TypeScript modules (`src/lib/`) with unit tests so UI and Edge Functions stay aligned.
4. **Verify every change before declaring done:**
   - Run `npx tsc --noEmit` (zero errors).
   - Run `npx expo lint` (zero errors).
   - Run relevant unit tests (permissions resolver, cycle math, balance calculator, bond signals).
   - For Realtime/RLS tickets, verify with two logged-in partner sessions (or JWT tests).

---

## 5. Common AI Failure Modes to Prevent

| Failure Mode | Rule to Prevent It |
|---|---|
| Inventing Gluestack/NativeWind `className` props | Reject any PR importing `nativewind` or `@gluestack-ui/*`; use `@expo/ui` props or `StyleSheet.create`. |
| Hallucinating outdated Expo SDK 49–54 APIs | Check `package.json` (`~58.0.26`) and `node_modules/@expo/ui/build/` or `docs.expo.dev/versions/v58.0.0/` first. |
| Exposing partner-hidden data in client state | Enforce locked/hidden checks in Postgres RLS/RPCs, not `.filter()` in React components. |
| Breaking `src/app/` with helper files | Keep `src/app/` strictly for route files and `_layout.tsx`; move helpers to `src/features/` or `src/lib/`. |
| Forgetting loading/offline/empty states | Every data screen must explicitly render Loading, Empty, Error, and Partner-Not-Linked states. |
