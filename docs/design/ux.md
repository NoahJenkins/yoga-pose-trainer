# Yoga Pose Trainer: UX & Visual Design Spec (v1, pre-factory)

**Changelog:** v1.1, 2026-12-30 — applied Jarvis's engineering decisions, added the no-clip state and single-level undo, applied Noah's product decisions, and aligned pose detail with Wanda's `poses.md` fields.

| | |
|---|---|
| **Owner (design)** | Emma · Creative Director |
| **Engineering lead** | Jarvis · Lead Engineer (hands off to the software factory) |
| **Pose content & safety** | Wanda · Health & Fitness |
| **Status** | v1.1 for review, Dec 30, 2026 |
| **Stack (v1)** | React + Vite + TypeScript, react-three-fiber / three.js / @react-three/drei, static hosting on Vercel Hobby. Working name: "Yoga Pose Trainer". **No accounts.** All progress lives in the browser. |

> **Content boundary.** Pose cues, common mistakes, modifications, contraindications, caution flags, and any health claims belong to Wanda. This spec only defines **where** that content goes (slots marked `[[WANDA: …]]`) and its **shape** (schema in §14). Example pose names in wireframes (e.g. "Warrior II") are labels for layout only, not content.

---

## Contents
1. Goals, audience, principles
2. Scope & technical constraints (v1)
3. Sitemap & routes
4. User flows
5. Screen specs (Home, Library, Pose detail, Study session, Progress, Flow player, Settings/Data, no-clip state)
6. Global states: loading, empty, error
7. Component inventory
8. Responsive behavior
9. Keyboard shortcuts
10. Accessibility
11. Microcopy (UI strings) + Home page copy + safety disclaimer
12. Visual style system
13. 3D scene & character art direction
14. Pose content data schema
15. SRS & progress data model
16. Acceptance criteria
17. Open questions
18. Asset index

---

## 1. Goals, audience, principles

**Product.** A free website that teaches yoga poses through (a) pose flash cards scheduled with spaced repetition, (b) an interactive 3D animation of each pose in the browser, and (c) progress tracking. A flow player (a sequence of poses with timers) is deferred to **product v1.1**.

**Launch content.** Launch with the poses in Wanda's `poses.md` that are **finished**, up to 36, as flash cards. Unfinished poses are not published. A published pose without a safety-approved animation clip shows a still image instead (§5.8).

**Audience.** Beginners to intermediate home practitioners, mostly on phones, often with a few spare minutes. Many are visual learners who want to *see* alignment rather than read it. Assume no prior Sanskrit knowledge.

**Goals (v1).**
- G1. A new visitor can start a study session within one tap of landing, with no sign-up.
- G2. Each review card takes under ~15 seconds: look, recall, flip, rate.
- G3. The 3D viewer makes the pose and the transition into it understandable from any angle.
- G4. Progress feels encouraging, never punishing (no "you broke your streak" guilt).
- G5. Runs well on mid-range phones and stays on free hosting tiers.

**Design principles.**
1. **Calm first.** Generous whitespace, soft neutrals, one accent, slow gentle motion.
2. **Show, then tell.** The 3D figure or its still image is the hero on every pose surface.
3. **One primary action per screen.**
4. **Mobile-first, thumb-reachable.** Primary actions sit in the bottom third on phones.
5. **Accessible by default.** Keyboard, screen reader, reduced motion, and contrast are requirements, not extras.

---

## 2. Scope & technical constraints (v1)

| Area | v1 decision |
|---|---|
| Framework | React 18+ with Vite and TypeScript. Client-side routing with React Router (or equivalent). Static build. |
| Hosting | **Confirmed: Vercel Hobby (free)**, static build. Configure SPA rewrites so deep links such as `/poses/:poseId` load `index.html`. No server functions. |
| Auth | **None.** No accounts, no login UI. |
| Persistence | **Decided:** **IndexedDB via `idb`** for SRS cards and review log, with a **localStorage fallback**. No Dexie. localStorage also holds small settings. See §15. |
| Data portability | **Decided:** **Export / import progress as a JSON file** in v1 (the only backup without accounts). |
| 3D | `three`, `@react-three/fiber`, `@react-three/drei`. Character and clips as GLB (glTF 2.0), **compressed with Meshopt via `gltfpack`**. Decode with three.js `MeshoptDecoder`. Character is the **Quaternius CC0 mannequin** (§13). Lazy-load the 3D bundle only on screens that show 3D. |
| Content | Pose content is static JSON shipped with the build (`/content/poses.json`; `/content/flows.json` in product v1.1), validated against the schema in §14 at build time. |
| Fonts | Self-hosted via `@fontsource` packages (Fraunces, Nunito Sans). No runtime calls to Google Fonts. |
| Icons | `lucide-react`. |
| Animation production | **Decided:** a placeholder mannequin ships first. Real clips are hand-keyed in Blender by a headless `bpy` script driven by Wanda's keyframes and hold times. Rokoko/DeepMotion capture only if a pose needs it (§13.5). |
| SRS algorithm | **Decided: SM-2**, with four grades (Again / Hard / Good / Easy), specified in §15. Undo is v1 and covers the last rating only (§5.4). |
| Analytics | None in v1 (keeps it free and private). |
| Offline | **Decided: no PWA or offline mode in v1.** A service worker is a follow-up. |

**Out of scope for v1:** accounts, sync across devices, social features, payments, video, audio narration, user-authored poses, PWA/offline mode, Flow player (product v1.1), Mixamo assets.

### Confirmed product decisions (Noah)
- **Working name:** **"Yoga Pose Trainer"**. `yoga-pose-trainer` remains only the repository/storage identifier.
- **Hosting:** **Vercel Hobby (free)**.
- **Brand:** no existing brand colors; use the palette in §12 and on the style board.
- **Flows:** Flow player and its routes ship in **product v1.1**. Hide all flow navigation and Home teasers in v1; retain the wireframes (§5.6).
- **Dark theme:** optional in v1, **only if cheap to implement**. If included, follow the system setting `prefers-color-scheme` automatically; no separate theme toggle (§12.1).
- **Launch poses:** publish Wanda's finished poses only, up to 36. Published poses without a safety-approved clip use a still image (§5.8).

---

## 3. Sitemap & routes

```mermaid
graph TD
  H["/ Home"] --> S["/study Study session"]
  H --> L["/poses Pose library"]
  H --> P["/progress Progress"]
  H --> F["/flows Flows (product v1.1)"]
  L --> D["/poses/:poseId Pose detail"]
  D --> S2["/study?pose=:poseId Study this pose"]
  D --> D2["/poses/:relatedId Easier / harder pose"]
  S --> SUM["Session summary (state of /study)"]
  F --> FP["/flows/:flowId Flow player"]
  H --> SET["/settings Settings & data"]
  P --> SET
  ANY["Any route"] --> NF["* Not found"]
```

| Route | Screen | Notes |
|---|---|---|
| `/` | Home / dashboard | Hero, today's due count, quick actions, featured poses. |
| `/poses` | Pose library | Grid of pose cards; search + filters via query params (`?difficulty=&category=&q=`). |
| `/poses/:poseId` | Pose detail | 3D viewer + Wanda content slots + easier/harder variations. Unknown id → not-found state. |
| `/study` | Flash-card study session | Optional `?pose=:poseId` to study one pose; `?deck=new` to learn new poses only. |
| `/progress` | Progress | Streak, counts, heatmap, per-pose mastery. |
| `/flows` | Flow list (product v1.1) | |
| `/flows/:flowId` | Flow player (product v1.1) | |
| `/settings` | Settings & data | Motion preference, daily new-card limit, export/import, reset, disclaimer, credits. |
| `*` | Not found | Friendly message + link Home. |

**Navigation.**
- **Mobile (< 768px):** bottom tab bar, fixed, 4 tabs: **Home** (house), **Poses** (person-standing), **Study** (layers), **Progress** (chart-no-axes-column). From product v1.1, Flows is reached from Home and Library. Settings via a gear icon in the Home header. The tab bar is **hidden during an active study session and flow playback** to avoid mis-taps; an "End session" / "Exit" control replaces it.
- **Desktop (≥ 1024px):** top header bar: logo/wordmark left; Home, Poses, Study, Progress center (add Flows in product v1.1); settings gear right.
- **Tablet (768–1023px):** top header like desktop.

---

## 4. User flows

### 4.1 First run / onboarding
No multi-step wizard. Onboarding is a single dismissible welcome card on Home plus an inline safety note.

1. Visitor lands on `/`. App checks IndexedDB for a progress record. None found → **first-run state**.
2. **Safety acknowledgement (per Wanda's content spec):** before the first practice, show Wanda's full disclaimer (`poses.md` §1) in a dialog or full-screen sheet with one button, **"I understand"**. Store `disclaimerAcceptedAt` in `meta`. It is shown once, and the disclaimer stays reachable from every pose card, pose detail, and animation screen via the short safety note. Home shows the welcome card: headline, one-sentence explanation, primary button **"Start with 5 poses"**, secondary link **"Browse poses"**, and the short safety note with a link to the full disclaimer.
3. Tapping "Start with 5 poses" creates the progress record (with `onboardedAt`), marks the welcome card dismissed, and opens `/study?deck=new` with up to 5 new poses (the daily new-pose default).
4. First card of the first-ever session shows a one-time coach-mark strip: *"Try to name the pose, then tap the card to reveal. Space flips, 1–4 rate."* Dismissed by the first flip; never shown again.
5. After the session, the summary screen offers **"See your progress"** and **"Back home"**.

Returning visitor: Home shows the dashboard state (§5.1).

### 4.2 Daily review session
1. Entry: Home "Review N due" button, Study tab, or `/study`.
2. Session queue = due review cards + due learning cards + new poses up to the remaining daily new limit, ordered: learning due → reviews due → new. Cap a session at 40 cards; remaining cards stay due.
3. For each card: **front** (figure in pose + prompt) → user recalls → **flip** (tap card, "Show answer", or Space) → **back** (names + key info) → **rate** Again / Hard / Good / Easy (buttons or keys 1–4). Each button shows the next interval it would schedule.
4. Again re-queues the card later in the same session (after the learning step, §15).
5. Session progress bar advances per card completed (a card rated Again is not "completed" until later rated Hard/Good/Easy).
6. Queue empty → **summary**: cards reviewed, accuracy-ish breakdown by grade, streak status, next due count/time. Buttons: "Study more" (only if more cards exist), "See progress", "Done".
7. "End session" (X) at any time → confirm only if ≥ 1 card was shown; answered cards are already saved.

### 4.3 Browsing the pose library
1. `/poses` → grid. Search by English or Sanskrit name; filter chips for difficulty (1–3) and category.
2. Each library card shows thumbnail (still image), English name, Sanskrit name, difficulty badge, and a small mastery dot (new / learning / learned / mastered).
3. Tap → `/poses/:poseId`. Back returns to the library with filters and scroll position preserved (filters live in the URL).

### 4.4 Pose detail
1. If the pose has a safety-approved clip, the viewer loads (poster still shown meanwhile), then plays the **enter** clip once and continues into the looping **hold** clip with subtle continuous breathing (unless reduced motion; §13.5). If there is no safety-approved clip, the viewer shows the no-clip state (§5.8).
2. User orbits, plays/pauses, scrubs keyframes, changes speed.
3. Scrolls Wanda's content sections, then easier/harder variations.
4. Actions: **"Study this pose"** (→ `/study?pose=`), **"Add to review" / "Suspend"** toggle for this pose's card.

### 4.5 Flow (product v1.1)
1. `/flows` → choose a flow → `/flows/:flowId` shows overview (pose list, total time) → **Start**.
2. Player shows current pose in 3D (or still), countdown ring, next pose preview. Auto-advances through transition → hold.
3. Pause / previous / next / exit. End screen: "Flow complete", total time, "Practice again", "Back to flows". Flows do **not** change SRS scheduling in v1.

### 4.6 Backup / move device
Settings → **Export progress** downloads `yoga-progress-YYYY-MM-DD.json`. On another browser: Settings → **Import progress** → choose file → preview (counts, export date) → **Replace** or **Merge** → confirm.

---

## 5. Screen specs

Conventions: sizes in CSS px. "Mobile" = 375 × 812 reference viewport; "Desktop" = 1280 × 800. ASCII wireframes are low-fidelity; proportions are approximate. `[[WANDA: …]]` marks a content slot Wanda fills.

### 5.1 Home / Dashboard

**Purpose:** orient, show what's due today, get the user into a session in one tap.

**Layout blocks (top to bottom, mobile):**
1. Header: wordmark "Yoga Pose Trainer" left, settings gear right.
2. Greeting line: time-of-day neutral, e.g. "Welcome back" (returning) — no personal name (no accounts).
3. **Today card** (primary): "12 poses due today" + streak chip "🔥 4-day streak" (icon: Lucide `flame`) + primary button **"Review 12 poses"**. If nothing due: "You're all caught up for today." + secondary button "Learn new poses" (if new poses remain) or "Browse poses".
4. Quick stats row: 3 small tiles — **Learned**, **Mastered**, **Due**.
5. **Continue / featured poses**: horizontal scroll of 4–6 pose thumbnails (recently viewed, else the first six poses in `poses.md` order, or a curated starter set if Wanda flags poses as `featured: true`).
6. Flows teaser card (**product v1.1 only**; hidden in v1): "Try a 10-minute flow".
7. Short safety note (one line + "Read safety notes" link).
8. Bottom tab bar.

**First-run variant:** blocks 3–4 are replaced by the welcome card (§4.1, copy in §11.3).

**Desktop:** two-column under the header: left column (≈ 7/12) Today card + stats; right column (≈ 5/12) featured poses + flows teaser. Content max-width 1120px, centered.

**Mobile (first run)**
```
┌───────────────────────────────┐
│ Yoga Pose Trainer         [⚙] │
├───────────────────────────────┤
│ ╭───────────────────────────╮ │
│ │   [ illustration / 3D     │ │
│ │     still of figure ]     │ │
│ │                           │ │
│ │ Learn yoga poses,         │ │
│ │ one card at a time.       │ │
│ │ Short reviews with a 3D   │ │
│ │ guide you can turn around.│ │
│ │                           │ │
│ │ [ Start with 5 poses   ]  │ │
│ │   Browse poses            │ │
│ ╰───────────────────────────╯ │
│ ⓘ Practice within your        │
│   limits. Read safety notes › │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Mobile (returning)** — the Flow teaser shown here appears only in product v1.1.
```
┌───────────────────────────────┐
│ Yoga Pose Trainer         [⚙] │
│ Welcome back                  │
│ ╭───────────────────────────╮ │
│ │ 12 poses due today        │ │
│ │ (🔥 4-day streak)         │ │
│ │ [    Review 12 poses   ]  │ │
│ ╰───────────────────────────╯ │
│ ┌────────┐┌────────┐┌───────┐ │
│ │ 18     ││ 6      ││ 12    │ │
│ │Learned ││Mastered││ Due   │ │
│ └────────┘└────────┘└───────┘ │
│ Recently viewed               │
│ ┌─────┐┌─────┐┌─────┐┌─────┐  │
│ │thumb││thumb││thumb││thumb│→ │
│ │name ││name ││name ││name │  │
│ └─────┘└─────┘└─────┘└─────┘  │
│ ╭───────────────────────────╮ │
│ │ Try a 10-minute flow    › │ │
│ ╰───────────────────────────╯ │
│ ⓘ Read safety notes ›         │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Desktop (returning)** — the Flow teaser shown here appears only in product v1.1.
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress                [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│  Welcome back                                                            │
│  ╭───────────────────────────────────────╮  ╭──────────────────────────╮ │
│  │ 12 poses due today                    │  │ Recently viewed          │ │
│  │ (🔥 4-day streak)                     │  │ ┌─────┐ ┌─────┐ ┌─────┐  │ │
│  │                                       │  │ │thumb│ │thumb│ │thumb│  │ │
│  │ [ Review 12 poses ]  Browse poses     │  │ └─────┘ └─────┘ └─────┘  │ │
│  ╰───────────────────────────────────────╯  │ ┌─────┐ ┌─────┐ ┌─────┐  │ │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐    │ │thumb│ │thumb│ │thumb│  │ │
│  │ 18       │ │ 6        │ │ 12       │    │ └─────┘ └─────┘ └─────┘  │ │
│  │ Learned  │ │ Mastered │ │ Due      │    ╰──────────────────────────╯ │
│  └──────────┘ └──────────┘ └──────────┘    ╭──────────────────────────╮ │
│                                             │ Try a 10-minute flow   › │ │
│  ⓘ Practice within your limits.             ╰──────────────────────────╯ │
│    Read safety notes ›                                                   │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = skeleton blocks for Today card and tiles (no spinner). Storage unavailable (e.g. private mode blocking IndexedDB) = inline notice "Your progress can't be saved in this browser mode. You can still study." and the app works in memory. Content load failure = error state (§6).

---

### 5.2 Pose Library (`/poses`)

**Blocks:** header with title "Poses"; search field (placeholder "Search poses"); horizontally scrollable filter chips: **All · 1 · Foundational · 2 · Beginner · 3 · Gentle progression** and category chips from content (`category` values); result count ("{n} poses", the number of published poses); responsive grid of **PoseTile**s.

**PoseTile:** 4:5 thumbnail (still image, `loading="lazy"`), `english_name` (semibold), `sanskrit_name` (smaller, muted, italic), difficulty badge, mastery indicator (dot + text label for screen readers: "Mastered"). Entire tile is one link.

**Grid columns:** mobile 2; ≥ 640px 3; ≥ 1024px 4; ≥ 1280px 5.

**Mobile**
```
┌───────────────────────────────┐
│ Poses                         │
│ [🔍 Search poses            ] │
│ (All)(1 Foundational)(2 Beg.)→│
│ (Standing)(Seated)(Balance) → │
│ {n} poses                     │
│ ┌────────────┐ ┌────────────┐ │
│ │  [thumb]   │ │  [thumb]   │ │
│ │            │ │            │ │
│ │ Pose name  │ │ Pose name  │ │
│ │ sanskrit   │ │ sanskrit   │ │
│ │ 1 Found. ● │ │ 2 Begin. ● │ │
│ └────────────┘ └────────────┘ │
│ ┌────────────┐ ┌────────────┐ │
│ │  [thumb]   │ │  [thumb]   │ │
│ └────────────┘ └────────────┘ │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress                [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ Poses                                          [🔍 Search poses        ] │
│ (All) (1 Foundational) (2 Beginner) (3 Gentle prog.) (Standing) (Seated) │
│ {n} poses                                                                │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐              │
│ │ [thumb] │ │ [thumb] │ │ [thumb] │ │ [thumb] │ │ [thumb] │              │
│ │ name    │ │ name    │ │ name    │ │ name    │ │ name    │              │
│ │ sanskrit│ │ sanskrit│ │ sanskrit│ │ sanskrit│ │ sanskrit│              │
│ └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘              │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ …                                    │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = 6 skeleton tiles. Empty search = "No poses match '{query}'." + "Clear filters". Error = §6.

---

### 5.3 Pose Detail (`/poses/:poseId`)

Wireframes: [mobile](wireframe-pose-detail-mobile.png) · [desktop](wireframe-pose-detail-desktop.png)

**Purpose:** learn one pose in depth: see it from any angle, watch the transition in, read Wanda's guidance.

**Blocks:**
1. Top bar: back button (returns to library or previous), `english_name` as the visible page title, overflow menu (⋯): "Suspend from reviews" / "Resume reviews". Only one `<h1>` per page: the title in the title block is the `<h1>`.
2. **3D viewer** (component `PoseViewer`): aspect 1:1 on mobile (min height 320, max 60vh), 4:3 on desktop. Poster still image shown until the model is ready.
   - Overlay controls, bottom of viewer: **Play/Pause** (left), **step controls** ◀ step ▶ with step label ("Keyframe 2 of 4 · [[WANDA: keyframes]]"), **speed** segmented control (0.25× / 0.5× / 1×), **Reset view** (rotate-ccw icon).
   - Mobile viewer: timeline first, then one row of buttons (play/pause, previous, next, speed, reset), then the keyframe label on its own line below the buttons.
   - Timeline scrubber: draggable, with tick marks at each keyframe.
   - Hint chip, first visit only: "Drag to rotate · Pinch to zoom".
   - Orbit: drag/one-finger rotate; pinch or wheel zoom (clamped); no pan. Polar angle clamped 30°–100° from vertical so the camera never goes under the floor. Auto-rotate: off by default; toggle in viewer menu.
   - **Caution badge strip directly below the viewer:** compact badges for `caution_flags`, using Wanda's flag vocabulary (`poses.md` §2). Show this strip for every viewer state, including no-clip and reduced motion, so the badges accompany the animation as Wanda requires. Hide the strip when the pose has no flags.
3. Title block, in `poses.md` field order: `english_name` (`h1`), `sanskrit_name` (`sanskrit_ascii` is used for search only), **category** chips (primary first, then optional secondary), **difficulty** badge. No summary field: Wanda's schema has none.
   - Difficulty labels: **1 · Foundational**, **2 · Beginner**, **3 · Gentle progression**. Wanda's definitions: 1 = foundational; 2 = beginner with more balance, strength, or mobility; 3 = optional harder variation that remains gentle and safe. Use the same labels in the library and on flash cards.
4. Mastery strip: state label + next due ("Learned · next review in 6 days") and button **"Study this pose"**.
5. Content sections, **in the same order as `poses.md` §3**, each a collapsible `<section>` on mobile (Cues open by default), all open on desktop:
   1. **Cues** — `cues` (3–5 items)
   2. **Common mistakes** — `common_mistakes` (2–4 items)
   3. **Modifications** — `modifications` (1–2 items). If a modification has its own safety-approved clip, show a toggle on that item to view it; otherwise show text only.
   4. **Contraindications** — `contraindications` — visually distinct card with warning icon and the caution color tokens (§12). Always expanded; never collapsible.
   5. **Easier variations** — `easier` (1–3 pose ids), rendered as a horizontal row of PoseTiles.
   6. **Harder variations** — `harder` (1–3 pose ids), rendered as a separate horizontal row of PoseTiles, with the caption "Optional progression". These are suggestions, not automatic flow transitions.
   7. **Keyframes** — `keyframes` (3–5 numbered frames: entry, held pose, exit), an ordered list with each frame's duration in seconds and Wanda's text including breath labels. Each keyframe maps to a clip and time (§13.5); tapping a frame seeks the viewer there and pauses when an approved clip exists; in reduced motion it shows that frame's still; in the no-clip state the list is plain text.
   8. **Caution flags** — `caution_flags` — full list of Wanda's caution wording for each flag. Skip this section and the strip when flags are none.
6. Short safety note + link to full disclaimer.

**Mobile**
```
┌─────────────────────────────────────────┐
│ [←]  Pose name                     [⋯]  │
│ +-------------------------------------+ │
│ |                                     | │
│ |            [ 3D FIGURE ]            | │
│ |                                     | │
│ |  (drag to rotate)                   | │
│ |  ──●────|──────|─────────           | │
│ |  [❚❚] [◀][▶] Keyframe 2/4  0.5×     | │
│ |                        [↺ reset]    | │
│ +-------------------------------------+ │
│ △ [[WANDA: caution_flags]]              │
│ Pose name (english_name)                │
│ Sanskrit name (sanskrit_name)           │
│ [category: Standing]                    │
│ [difficulty: 1 · Foundational]          │
│ +-------------------------------------+ │
│ | Learned · next in 6 days            | │
│ | [        Study this pose          ] | │
│ +-------------------------------------+ │
│ ▾ Cues                                  │
│   • [[WANDA: cues]]                     │
│ ▾ Common mistakes                       │
│   • [[WANDA: common_mistakes]]          │
│ ▸ Modifications                         │
│   [[WANDA: modifications]]              │
│ +-------------------------------------+ │
│ | △ Contraindications                 | │
│ | [[WANDA: contraindications]]        | │
│ +-------------------------------------+ │
│ Easier variations                       │
│ [thumb] [[WANDA: easier]] ›             │
│ Harder variations                       │
│ [thumb] [[WANDA: harder]] ›             │
│ ▸ Keyframes                             │
│   1. [[WANDA: keyframes]]  (2 s)        │
│   2. [[WANDA: keyframes]]  (2 s)        │
│ Caution flags                           │
│ [[WANDA: caution_flags]]                │
│ ⓘ Read safety notes ›                   │
├─────────────────────────────────────────┤
│ [Home]   [Poses]   [Study]   [Progress] │
└─────────────────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer     Home   Poses   Study   Progress               [⚙]          │
├──────────────────────────────────────────────────────────────────────────────────┤
│ [←] Back to poses                                                                │
│ ┌──────────────────────────────┐  Pose name (english_name)        [⋯]            │
│ │                              │  Sanskrit name (sanskrit_name)                  │
│ │                              │  [Standing] [1 · Foundational]                  │
│ │        [ 3D FIGURE ]         │  [Learned · next in 6 days] [Study]             │
│ │                              │  Cues                                           │
│ │                              │    • [[WANDA: cues]]                            │
│ │  ───●────|──────|──────────  │  Common mistakes                                │
│ │  [❚❚] [◀][▶] Keyframe 2 of 4 │    • [[WANDA: common_mistakes]]                 │
│ │  Speed (.25×)(.5×)(●1×)      │  Modifications                                  │
│ │                    [↺ Reset] │    • [[WANDA: modifications]]                   │
│ └──────────────────────────────┘  ┌───────────────────────────────┐              │
│ △ [[WANDA: caution_flags]]        │ △ Contraindications           │              │
│                                   │ [[WANDA: contraindications]]  │              │
│ ⓘ Read safety notes ›             └───────────────────────────────┘              │
│                                   Easier:  [thumb] [[WANDA: easier]]             │
│                                   Harder:  [thumb] [[WANDA: harder]]             │
│                                   Keyframes                                      │
│                                     1. [[WANDA: keyframes]] (2 s)                │
│                                   Caution flags                                  │
│                                     [[WANDA: caution_flags]]                     │
└──────────────────────────────────────────────────────────────────────────────────┘
```
Desktop: viewer column ≈ 7/12, sticky (stays in view while content scrolls); content column ≈ 5/12.

**States:** viewer loading = poster still + small "Loading 3D…" label bottom-left. **No safety-approved clip** = §5.8. WebGL unavailable or model load failure = poster still stays, all viewer controls hidden, caption "3D view unavailable. Showing a still image." Reduced motion = still-frame mode (§10.4). Unknown pose id = "We couldn't find that pose." + "Back to poses". Content slot empty (Wanda hasn't filled it) = section hidden entirely (not an empty heading).

---

### 5.4 Flash-card Study Session (`/study`)

Wireframes: [front mobile](wireframe-flashcard-front-mobile.png) · [back mobile](wireframe-flashcard-back-mobile.png) · [front desktop](wireframe-flashcard-front-desktop.png) · [back desktop](wireframe-flashcard-back-desktop.png)

**Purpose:** fast recall practice. One card at a time, front → flip → rate.

**Session chrome (both sides):**
- Top bar: **✕ End session** (left), **session progress bar** (center, with text "5 / 18" to its right), **Undo** button (right). The Undo button is disabled (not hidden) until the first rating and whenever no undo is available.
- After a rating, a toast also appears: "Rated Good." with an **Undo** button. On mobile it sits below the top bar, above the next card; on desktop it sits at the bottom right. It must not cover Show answer or the grade buttons.
- Card area centered.
- Bottom: action area (front: "Show answer"; back: four grade buttons). On mobile this is pinned above the safe-area inset.

**Front**
- Visual: the pose shown as the **3D figure holding the pose** (plays the subtle **hold** breathing loop, slowly orbitable; auto-rotate off; starts directly in the held pose without replaying the entrance) — or, if reduced motion / WebGL unavailable / low-power fallback, the **still image**. On the front the viewer allows orbit but **tapping the figure flips the card**; a drag of > 8px is treated as orbit, not a tap.
- Prompt under the visual: **"What's this pose?"**
- Small helper: "Tap to reveal" (hidden after first session).
- Action: full-width button **"Show answer"** (Space).

**Back**
- Smaller visual (≈ 40% of front height on mobile) so text fits; on desktop the visual stays left and the answer sits right.
- **English name** (`h2`, display font), **Sanskrit name** + transliteration.
- **Key cues:** first 3 items of `[[WANDA: cues]]`, preserving Wanda's wording.
- Chips: `category`, `difficulty`.
- Caution badges: `caution_flags` (hide if none).
- Safety link: **"Read safety notes ›"**.
- Link: **"See full pose ›"** opens `/poses/:poseId` in the same tab; returning resumes the same card on its back.
- **Grade buttons**, 4 across (2 × 2 on very narrow < 340px):

| Button | Key | Color token | Sublabel |
|---|---|---|---|
| **Again** | 1 | `grade-again` (clay) | next interval, e.g. "<10 min" |
| **Hard** | 2 | `grade-hard` (ochre) | e.g. "1 d" |
| **Good** | 3 | `grade-good` (sage) | e.g. "3 d" |
| **Easy** | 4 | `grade-easy` (blue) | e.g. "5 d" |

Sublabels are computed by the scheduler preview (§15.4) and formatted as "<10 min", "1 d", "6 d", "2 wk", "3 mo".

**Undo (v1, required)**
- **Availability:** after every rating, including the rating that completes the session. Works on the next card's front or back, in single-pose mode, and on the session summary.
- **Affordances:**
  1. **Toast** immediately after rating: "Rated {grade}." + **Undo** button. Visible for 5 seconds; pause the timer while hovered or focused. It does not take focus. A new rating replaces the existing toast.
  2. **Persistent Undo button** in the study top bar (Lucide `undo-2` + "Undo"), and on the session summary. It stays enabled until the next rating or until the user leaves the session, so the user can still undo after the toast disappears. Before the first rating it is disabled.
- **Shortcuts:** **Z** or **Ctrl+Z** (Windows/Linux) / **Cmd+Z** (macOS). Both affordances and both shortcuts perform the same action.
- **One level deep:** only the most recent rating can be undone. After undoing, disable Undo; a second Z does nothing. Rating another card overwrites the stored snapshot.
- **What is restored:** the previous card, already flipped to its **back**, ready to rate again; the card's full SRS state before the rating (if it was new, it returns to new); the session queue (remove any re-queued copy created by Again and restore the interrupted next card behind it); session progress and grade counts; `dailyStats` (reviews and new-pose count) and the streak derived from them.
- **Persistence:** keep one in-memory snapshot. Write the restoration to storage atomically: restore the card, restore `dailyStats`, and delete the undone `reviewLog` entry. If storage fails, restore in memory and show the save-error toast.
- **Cleared when:** the user ends or leaves the session, reloads the page, imports progress, or resets progress. Opening "See full pose" and returning to the same session preserves it.
- **Accessibility:** button label "Undo last rating"; after undo, focus the restored answer heading and announce "Rating undone. {English name}. Rate your recall." Ignore key auto-repeat.
- No redo in v1.

**Flip animation:** 3D Y-axis card flip, 300 ms, ease-out. Reduced motion: crossfade 150 ms, no rotation.

**Mobile: front** (shown after a previous rating, with the undo toast)
```
┌───────────────────────────────┐
│ [✕] ▓▓▓▓▓░░░░ 5/18  [↶ Undo]  │
│ Rated Good.          [Undo]   │
│                               │
│                               │
│ ╭───────────────────────────╮ │
│ │                           │ │
│ │                           │ │
│ │     [ 3D FIGURE IN        │ │
│ │       POSE / STILL ]      │ │
│ │                           │ │
│ │                           │ │
│ │                           │ │
│ ├───────────────────────────┤ │
│ │     What's this pose?     │ │
│ │       Tap to reveal       │ │
│ ╰───────────────────────────╯ │
│                               │
│ [        Show answer       ]  │
│         Space to flip         │
└───────────────────────────────┘
   (tab bar hidden in session)
```

**Mobile: back**
```
┌───────────────────────────────┐
│ [✕] ▓▓▓▓▓░░░░ 5/18  [↶ Undo]  │
│ Rated Good.          [Undo]   │
│ ╭───────────────────────────╮ │
│ │   [ 3D FIGURE / STILL ]   │ │
│ ├───────────────────────────┤ │
│ │ Pose name                 │ │
│ │ Sanskrit name · translit. │ │
│ │ [Standing] [1 · Found.]   │ │
│ │ • [[WANDA: cues]]         │ │
│ │ • [[WANDA: cues]]         │ │
│ │ See full pose ›           │ │
│ ╰───────────────────────────╯ │
│ ┌──────┐┌──────┐┌──────┐┌────┐│
│ │Again ││ Hard ││ Good ││Easy││
│ │<10min││ 1 d  ││ 3 d  ││5 d ││
│ │  1   ││  2   ││  3   ││ 4  ││
│ └──────┘└──────┘└──────┘└────┘│
└───────────────────────────────┘
```

**Desktop: front**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [✕ End session]     ▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░  5 / 18     [↶ Undo]         │
│                    Rated Good.   [↶ Undo  (Z)]                           │
│                                                                          │
│                                                                          │
│                  ╭──────────────────────────────╮                        │
│                  │                              │                        │
│                  │                              │                        │
│                  │    [ 3D FIGURE IN POSE ]     │                        │
│                  │                              │                        │
│                  │                              │                        │
│                  ├──────────────────────────────┤                        │
│                  │      What's this pose?       │                        │
│                  ╰──────────────────────────────╯                        │
│                  [         Show answer         ]                         │
│                   Space to flip · drag to rotate                         │
└──────────────────────────────────────────────────────────────────────────┘
```

**Desktop: back**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [✕ End session]     ▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░  5 / 18     [↶ Undo]         │
│                    Rated Good.   [↶ Undo  (Z)]                           │
│                                                                          │
│                                                                          │
│        ╭──────────────────────────────────────────────────╮              │
│        │                        │ Pose name               │              │
│        │                        │ Sanskrit name · translit│              │
│        │  [ 3D FIGURE IN POSE ] │ [Standing] [1 · Found.] │              │
│        │                        │ • [[WANDA: cues]]       │              │
│        │                        │ • [[WANDA: cues]]       │              │
│        │                        │ See full pose ›         │              │
│        ╰──────────────────────────────────────────────────╯              │
│        ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐               │
│        │  Again   │ │   Hard   │ │   Good   │ │   Easy   │               │
│        │  <10 min │ │   1 d    │ │   3 d    │ │   5 d    │               │
│        │    1     │ │    2     │ │    3     │ │    4     │               │
│        └──────────┘ └──────────┘ └──────────┘ └──────────┘               │
└──────────────────────────────────────────────────────────────────────────┘
```
Desktop card max width 760px (back) / 480px (front). Grade buttons min width 120px, height 64px.

**Session summary**
```
┌───────────────────────────────┐
│                               │
│        [ calm check mark ]    │
│      Session complete         │
│   You reviewed 18 poses.      │
│                               │
│  Again 2 · Hard 3 · Good 10   │
│  · Easy 3                     │
│                               │
│  🔥 5-day streak              │
│  Next review: 4 poses         │
│  tomorrow                     │
│                               │
│ [      See progress        ]  │
│     ↶ Undo last rating        │
│        Done                   │
└───────────────────────────────┘
```

**States:**
- Loading: skeleton card.
- **Nothing due:** "You're all caught up." Sub: "Next review: {relative time}." Buttons: "Learn new poses" (if any unlearned and daily limit not reached), "Browse poses". If the daily new limit is reached: "You've learned today's new poses. Nice work." + "Browse poses".
- **No safety-approved clip:** §5.8. The card is still studied and rated normally.
- **Single-pose mode** (`?pose=`): one card; after rating → "Back to pose".
- Storage write failure: non-blocking toast "Couldn't save that answer on this device." Session continues in memory.

---

### 5.5 Progress (`/progress`)

Wireframes: [mobile](wireframe-progress-mobile.png) · [desktop](wireframe-progress-desktop.png)

**Blocks:**
1. Title "Progress".
2. **Streak card:** current streak (large number + "days"), longest streak, and a 7-day mini row of dots (Mon–Sun of current week) showing practiced days.
3. **Counts row:** four tiles — **Due**, **New** (not yet studied), **Learned**, **Mastered**. Definitions in §15.5.
4. **Review heatmap:** calendar grid, GitHub-style. Mobile: last 12 weeks, 7 rows (days) × 12 columns (weeks), horizontally scrollable to 26 weeks. Desktop: last 26 weeks. 5 intensity levels (0, 1–4, 5–9, 10–19, 20+ reviews). Legend "Less ▢▢▢▢ More". Month labels on top. Each cell has an accessible label/tooltip: "Tue, Dec 15: 12 reviews".
5. **Per-pose mastery list:** rows with thumbnail, name, mastery bar (0–100, §15.5), state label, next due. Sort control: "Due first" (default) / "Name" / "Mastery". Filter chips: All / Learning / Learned / Mastered / New. Tapping a row opens pose detail.
6. Link: "Export or import progress ›" → `/settings`.

**Mobile**
```
┌───────────────────────────────┐
│ Progress                      │
│ ╭───────────────────────────╮ │
│ │ 🔥 4                        │ │
│ │ day streak   Longest: 9   │ │
│ │ M  T  W  T  F  S  S       │ │
│ │ ●  ●  ●  ●  ○  ○  ○       │ │
│ ╰───────────────────────────╯ │
│ ┌──────┐┌──────┐┌──────┐┌────┐│
│ │ 12   ││ 10   ││ 18   ││ 6  ││
│ │ Due  ││ New  ││Learnd││Mstr││
│ └──────┘└──────┘└──────┘└────┘│
│ Reviews                       │
│      Oct    Nov    Dec        │
│ M  ▢▣▢▤▥▢▢▣▢▢▤▥▣▢▢            │
│ T  ▣▢▤▢▢▣▢▢▣▤▢▢▢▣▢            │
│ …  (7 rows × 12 weeks) →      │
│ Less ▢▣▤▥▦ More               │
│ Pose mastery      [Due first▾]│
│ (All)(Learning)(Mastered) →   │
│ ┌───────────────────────────┐ │
│ │[th] Pose name    Mastered │ │
│ │     ▓▓▓▓▓▓▓▓▓▓  next 21 d │ │
│ ├───────────────────────────┤ │
│ │[th] Pose name    Learning │ │
│ │     ▓▓▓░░░░░░░  due today │ │
│ └───────────────────────────┘ │
│ Export or import progress ›   │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress                [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ Progress                                          Export / import ›      │
│ ╭────────────────────────╮ ┌────────┐┌────────┐┌────────┐┌────────┐      │
│ │ 🔥 4 day streak        │ │ 12     ││ 10     ││ 18     ││ 6      │      │
│ │ Longest: 9             │ │ Due    ││ New    ││ Learned││Mastered│      │
│ │ M ● T ● W ● T ● F ○ S ○│ └────────┘└────────┘└────────┘└────────┘      │
│ ╰────────────────────────╯                                               │
│ Reviews · last 26 weeks                                                  │
│      Jul      Aug      Sep      Oct      Nov      Dec                    │
│ M  ▢▣▢▤▥▢▢▣▢▢▤▥▣▢▢▣▢▤▥▢▢▣▢▢▤▥▣▢▢▣▢▤▥▢▢▣▢▢▤▥▣▢▢                        │
│ …  (7 rows)                                                              │
│ Less ▢▣▤▥▦ More                                                          │
│                                                                          │
│ Pose mastery               (All)(Learning)(Learned)(Mastered) [Due first▾]│
│ ┌──────┬──────────────────┬──────────────────┬──────────┬─────────────┐  │
│ │[th]  │ Pose name        │ ▓▓▓▓▓▓▓▓▓▓ 100%  │ Mastered │ in 21 days  │  │
│ │[th]  │ Pose name        │ ▓▓▓░░░░░░░  30%  │ Learning │ due today   │  │
│ └──────┴──────────────────┴──────────────────┴──────────┴─────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = skeletons. **Empty (no reviews yet):** illustration + "Your progress will show up here." + "Start your first session". Error reading storage: "We couldn't read your saved progress." + "Try again" + "Export" disabled.

---

### 5.6 Flow Player (`/flows/:flowId`) — product v1.1 (not in v1)

Retained for product v1.1. Do not build or expose these screens in v1.

**Flow list (`/flows`):** cards with flow name, duration, pose count, difficulty. `[[WANDA: flow names, descriptions, sequencing]]`.

**Player blocks:**
- Top: ✕ Exit, flow name, "Pose 3 of 8".
- Viewer: 3D figure (plays the approved **enter** clip, then loops the **hold** clip with continuous breathing; plays **exit** before moving on) or still.
- **Countdown ring** around a large time readout ("0:24"), or a linear timer bar under the viewer on small screens.
- Current pose name + `[[WANDA: short cue for flow]]` (optional one line).
- Next-up preview chip: thumbnail + name.
- Controls: ◀ Previous · ▶/❚❚ Pause · Next ▶. Speed not needed; optional "Hold longer +15 s".
- Phases: **Transition** (e.g. 5 s, label "Moving into…") → **Hold** (pose duration) → next. Optional **Get ready** 3-2-1 before the first pose.
- Audio: optional soft chime at transitions, off by default (respects silent use).

**Mobile — product v1.1**
```
┌───────────────────────────────┐
│ [✕]  Flow name     Pose 3 / 8 │
│ ┌───────────────────────────┐ │
│ │                           │ │
│ │     [ 3D FIGURE ]         │ │
│ │                           │ │
│ └───────────────────────────┘ │
│          ╭─────────╮          │
│        ╱   0:24     ╲         │
│        ╲  Holding   ╱         │
│          ╰─────────╯          │
│        Pose name              │
│   [[WANDA: short cue]]        │
│ Next: [th] Next pose name     │
│                               │
│    [◀]    [ ❚❚ Pause ]   [▶]  │
└───────────────────────────────┘
```

**Desktop — product v1.1**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [✕ Exit]   Flow name                                        Pose 3 / 8   │
│ ┌────────────────────────────────────────────┐  ╭─────────╮              │
│ │                                            │ ╱   0:24     ╲            │
│ │                                            │ ╲  Holding   ╱            │
│ │              [ 3D FIGURE ]                 │  ╰─────────╯              │
│ │                                            │  Pose name                │
│ │                                            │  [[WANDA: short cue]]     │
│ │                                            │  Next: [th] Next pose     │
│ └────────────────────────────────────────────┘                           │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░  overall flow progress    │
│                   [◀ Previous]  [ ❚❚ Pause ]  [Next ▶]                    │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading; paused overlay ("Paused" + "Resume"); complete screen; reduced motion = still images per pose with crossfade; screen wake lock requested during playback if supported (nice-to-have).

---

### 5.7 Settings & Data (`/settings`)

Sections:
1. **Study:** "New poses per day" stepper (default 5, range 0–20); "Max cards per session" (default 40).
2. **Display & motion:** "Animation" radio: *Follow system* (default) / *Always reduce motion* / *Always animate*. "Show 3D on flash cards" toggle (off = stills; useful on slow devices).
3. **Your data:** "Export progress" (downloads JSON), "Import progress" (file picker → preview → Replace / Merge), "Reset all progress" (destructive; confirm dialog typing is not required, but requires pressing "Reset everything").
4. **About:** full safety disclaimer (§11.5), credits & licenses for the 3D character/animations (§13.6), app version.

**Mobile**
```
┌───────────────────────────────┐
│ [←] Settings                  │
│ STUDY                         │
│ New poses per day    [−] 5 [+]│
│ Max cards per session   40    │
│ DISPLAY & MOTION              │
│ Animation                     │
│ (●) Follow system             │
│ ( ) Always reduce motion      │
│ ( ) Always animate            │
│ Show 3D on flash cards  [on]  │
│ YOUR DATA                     │
│ [ Export progress ]           │
│ [ Import progress ]           │
│ [ Reset all progress ]        │
│ ABOUT                         │
│ Safety notes ›                │
│ Credits & licenses ›          │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```
Desktop: same sections in a single centered column, max-width 640px.

---

### 5.8 No safety-approved clip (v1 launch state)

Only Wanda's finished poses, up to 36, ship as flash cards at launch. A published pose is **playable in 3D** only when `media.animationStatus === "approved"` (Wanda approved the pose's clip set against the animation safety checklist in `poses.md` §6) **and** `media.animationUrl` and both the **enter** and **hold** clips exist. If the status is `none`, `draft`, or `pending-review`, or the clip data is missing, show the **no-clip state**. Do not load or render unapproved clips in production.

This is a normal content state, not an error: no retry button, no warning color, no loading label.

| | **No clip yet** | **Reduced motion** | **3D error** |
|---|---|---|---|
| Cause | No safety-approved clip exists | User prefers reduced motion (system or Settings) and an approved clip exists | Approved clip exists but WebGL or loading failed |
| Pose detail visual | One still image of the held pose (`media.posterUrl`) | Still images, starting with the held pose | One still image (`media.posterUrl`) |
| Pose detail controls | **Hidden**: no play/pause, scrubber, speed, reset, orbit, zoom, or keyframe navigation | **Previous / next keyframe** buttons and step label remain; switching frames changes the still instantly | Hidden |
| Note below the image | "Animation coming later. Showing a still image." | "Reduced motion: showing still frames." | "3D view unavailable. Showing a still image." |
| Flash card front and back | Same still on both sides; note shown on both | Still image; no "coming later" note | Still image + error caption |
| Keyframes list on detail | Plain text list; not interactive | Each item shows its corresponding still | Plain text list |
| Motion setting | Cannot be overridden by "Always animate" | Plays 3D if the user chooses "Always animate" | — |

**Shared layout**
- Keep the same frame size, radius, and `surface-sunken` background as the 3D viewer so the layout doesn't shift. Image uses `object-fit: contain` and is centered.
- Place the note **below the image, outside the frame**, in Caption style (12/16), `ink-muted`.
- Caution badge strip remains visible on detail; on flash cards, caution badges remain on the back.
- **Pose detail:** title, content, and **"Study this pose"** work as usual.
- **Flash cards:** tapping the still image on the front still flips the card. Show answer, grading, and scheduling are unchanged. The front must not reveal the pose name in the image, alt text, or note.
- **Accessibility:** `<img>` alt text comes from `media.altText`; detail fallback: "Still image of {english_name}." Flash-card front always uses: "Still image of a yoga pose." Flash-card back uses the same alt text as detail. The note is normal readable text.
- **Precedence:** no clip yet → reduced motion → user disabled 3D on flash cards → 3D error → 3D. If a pose has no clip and the user prefers reduced motion, show the no-clip state and note only.
- When an approved clip is published in a later build, the same pose card keeps its SRS progress and starts using 3D automatically.
- **Flow player (if shipped):** a flow step with no approved clip shows the same still image and note; the timer continues.

**Pose detail: no clip yet**
```
┌─────────────────────────────────────────┐
│ [←] Pose name                     [⋯]   │
│ +-------------------------------------+ │
│ |                                     | │
│ |       [ STILL IMAGE: held pose ]    | │
│ |                                     | │
│ |   (no timeline or viewer controls)  | │
│ +-------------------------------------+ │
│ Animation coming later.                 │
│ Showing a still image.                  │
│ △ [[WANDA: caution_flags]]              │
│ Pose name                               │
│ ...                                     │
│ [        Study this pose            ]   │
└─────────────────────────────────────────┘
```

**Flash card front: no clip yet** (the back uses the same still and note, with no controls)
```
┌─────────────────────────────────────────┐
│ [✕] ▓▓▓▓▓░░░░ 5/18  [↶ Undo]            │
│ +-------------------------------------+ │
│ |                                     | │
│ |       [ STILL IMAGE: held pose ]    | │
│ |                                     | │
│ |   (no viewer controls)              | │
│ +-------------------------------------+ │
│ Animation coming later.                 │
│ Showing a still image.                  │
│ --------------------------------------- │
│          What's this pose?              │
│ [            Show answer            ]   │
└─────────────────────────────────────────┘
```

**Pose detail: reduced motion, for comparison**
```
┌─────────────────────────────────────────┐
│ +-------------------------------------+ │
│ |   [ STILL IMAGE: keyframe 2 ]       | │
│ |                                     | │
│ |  [◀]  Keyframe 2 of 4          [▶]  | │
│ +-------------------------------------+ │
│ Reduced motion: showing still frames.   │
└─────────────────────────────────────────┘
```

---

## 6. Global states: loading, empty, error

| State | Pattern | Copy (see §11) |
|---|---|---|
| **Loading (app shell)** | Background color only for < 300 ms; after 300 ms show skeleton layout matching the target screen. Never a full-screen spinner. | — |
| **Loading (3D)** | Poster still image + small label "Loading 3D…" bottom-left of viewer. If > 10 s, add "Taking a while. You can keep reading." | |
| **Loading (data)** | Skeleton blocks with subtle shimmer (disabled under reduced motion). | |
| **Empty: nothing due** | Centered illustration (simple line figure), heading, one action. | "You're all caught up." |
| **Empty: no progress yet** | Same pattern. | "Your progress will show up here." |
| **Empty: search** | Inline in grid area. | "No poses match '{query}'." |
| **Error: content failed to load** | Full-area message + "Try again". | "We couldn't load the poses." |
| **No clip yet** | Still image + subtle note below; all viewer controls hidden. Details in §5.8. | "Animation coming later. Showing a still image." |
| **Reduced motion (3D)** | Still frames with previous/next keyframe buttons on detail. Details in §10.4. | "Reduced motion: showing still frames." |
| **Error: 3D failed / WebGL unavailable** | Fall back to still image inside the viewer frame; caption below. Rest of page works. | "3D view unavailable. Showing a still image." |
| **Error: storage unavailable** | Dismissible banner at top. | "Your progress can't be saved in this browser mode. You can still study." |
| **Error: import invalid** | Inline under import control. | "That file isn't a progress backup from this app." |
| **Not found (route or pose)** | Centered message + link Home / Poses. | "We couldn't find that page." |

Skeletons use `surface-sunken` with radius matching the real element. All state messages are in an `aria-live="polite"` region when they appear after load.

---

## 7. Component inventory

| Component | Used on | Variants | States |
|---|---|---|---|
| `AppHeader` | all (desktop/tablet) | — | — |
| `BottomTabBar` | all (mobile), hidden in session/flow | 4 tabs | active, inactive, focus |
| `Button` | all | primary, secondary, ghost, destructive; sizes md (44px) / lg (52px) | default, hover, active, focus-visible, disabled, loading |
| `IconButton` | viewer, session | 44 × 44 min | as Button |
| `Chip` / `FilterChip` | library, detail, progress | selectable filter, static label (level/category) | default, selected, focus |
| `SearchField` | library | with clear button | empty, filled, focus |
| `TodayCard` | home | due, caught-up, first-run welcome | loading skeleton |
| `StatTile` | home, progress | — | loading, zero value |
| `PoseTile` | library, home, easier/harder variations | grid, horizontal | loading skeleton, image error (placeholder figure icon), hover |
| `MasteryBadge` | tiles, detail, progress | new, learning, learned, mastered, suspended | — |
| `MasteryBar` | progress | — | 0–100 |
| `PoseViewer` | detail, study front/back, flow | interactive (detail), display (study), timed (flow) | loading, ready, playing, paused, no-clip, reduced-motion, error |
| `ViewerControls` | detail | — | play/pause, disabled at ends for step buttons |
| `TimelineScrubber` | detail | with step ticks | default, dragging, focus |
| `SpeedControl` | detail | segmented 0.25× / 0.5× / 1× | selected |
| `StepList` | detail | — | collapsed/expanded (mobile) |
| `ContentSection` | detail | cues, common mistakes, modifications, contraindications, easier, harder, keyframes, caution flags | collapsed/expanded; hidden if empty |
| `CautionCard` | detail | contraindications, caution flags | — |
| `CautionBadge` | detail, study back, flow | one per `caution_flags` value | — |
| `UndoControl` | study, summary | top-bar button, toast button | disabled, enabled |
| `FlashCard` | study | front, back | entering, flipping, flipped, exiting |
| `GradeButton` | study | again, hard, good, easy | default, hover, focus, pressed |
| `SessionProgress` | study | — | 0–100% |
| `SessionSummary` | study | completed, ended early | — |
| `StreakCard` | progress, home chip | — | 0 streak, active |
| `Heatmap` | progress | 12 / 26 weeks | loading, empty, hover tooltip |
| `MasteryList` / `MasteryRow` | progress | — | empty, filtered empty |
| `FlowTimer` | flow | ring, bar | running, paused, transition |
| `Dialog` | settings reset, end session, import | confirm, choice | open/closed; focus trapped |
| `Toast` | save errors | info, error | visible 5 s |
| `Banner` | storage warning | warning | dismissible |
| `EmptyState` | many | — | — |
| `Skeleton` | many | block, tile, text line | — |
| `SafetyNote` | home, detail, footer | short, full | — |

---

## 8. Responsive behavior

**Mobile-first.** Base styles target ≥ 320px width.

| Breakpoint | Min width | Layout changes |
|---|---|---|
| `sm` | 640px | Library grid 3 columns; grade buttons stay 4 across. |
| `md` | 768px | Bottom tab bar → top header nav. Pose detail becomes 2 columns at ≥ 900 if space allows; otherwise stays stacked until `lg`. |
| `lg` | 1024px | Pose detail 2 columns (viewer sticky left). Home 2 columns. Study back becomes side-by-side. Library 4 columns. |
| `xl` | 1280px | Library 5 columns. Content max-width 1120px centered. |

Rules:
- Page horizontal padding: 16px mobile, 24px tablet, 32px desktop.
- Touch targets ≥ 44 × 44px.
- Respect `env(safe-area-inset-*)` for bottom tab bar and pinned session actions.
- Text scales with user font size; layouts must not break at 200% zoom (WCAG 1.4.4) or 320px reflow (1.4.10).
- Viewer height: mobile `min(100vw − 32px, 60vh)` square; desktop 4:3 within its column.
- Landscape phones: study card visual shrinks; grade buttons remain visible without scrolling where possible.

---

## 9. Keyboard shortcuts

Shortcuts are ignored when focus is in a text input, textarea, select, or contenteditable element. Ignore shortcuts held with Ctrl/Cmd/Alt, **except** Ctrl/Cmd+Z for Undo during a study session.

| Context | Key | Action |
|---|---|---|
| Study, front | **Space** or **Enter** | Flip to back ("Show answer") |
| Study, back | **Space** | Replay / no-op (does not grade) |
| Study, back | **1** | Again |
| Study, back | **2** | Hard |
| Study, back | **3** | Good |
| Study, back | **4** | Easy |
| Study, front / back / summary | **Z**, **Ctrl+Z**, **Cmd+Z** | Undo the last rating (one level only) |
| Viewer, no-clip state | viewer keys | No action; viewer controls are not rendered |
| Study | **Esc** | End session (confirm if ≥ 1 card shown) |
| Study | **P** | Open "See full pose" |
| Viewer (focused) | **← / →** | Orbit left / right 15° |
| Viewer (focused) | **↑ / ↓** | Orbit up / down 15° |
| Viewer (focused) | **+ / −** | Zoom in / out |
| Viewer (focused) | **K** or **Space** (when viewer focused, not in study) | Play / pause |
| Viewer (focused) | **,** / **.** | Previous / next step |
| Viewer (focused) | **[** / **]** | Slower / faster speed |
| Viewer (focused) | **0** or **R** | Reset view |
| Viewer, reduced-motion still mode | **,** / **.** | Previous / next still frame |
| Flow player | **Space** | Pause / resume |
| Flow player | **← / →** | Previous / next pose |
| Flow player | **Esc** | Exit flow |
| Global | **Tab / Shift+Tab** | Move focus; visible focus ring |
| Global | **?** | Open shortcut help dialog (nice-to-have) |

On desktop study, show key hints on buttons (small "1"–"4", "Space"). Hide hints on touch-only devices (`@media (hover: none)`).

---

## 10. Accessibility

Target: **WCAG 2.2 AA**.

### 10.1 Structure & semantics
- One `<h1>` per screen; landmarks `header`, `nav`, `main`.
- "Skip to content" link as first focusable element.
- Route changes move focus to the page `<h1>` and update `document.title` ("Pose name · Yoga Pose Trainer").
- Bottom tabs/header nav use `<nav aria-label="Main">` with `aria-current="page"`.

### 10.2 Contrast
- Body text ≥ 4.5:1; large text (≥ 24px or ≥ 18.66px bold) ≥ 3:1; UI component boundaries and focus indicators ≥ 3:1. Token pairs verified in §12.1.
- Mastery and grade meaning is never conveyed by color alone: grade buttons have text labels; mastery uses text labels plus dot shape.

### 10.3 Focus
- `:focus-visible` ring: 2px `focus` color + 2px offset.
- Dialogs trap focus, close on Esc, return focus to the trigger.

### 10.4 Motion & reduced motion
- Honor `prefers-reduced-motion: reduce`, plus the in-app override in Settings (§5.7).
- If the pose has no safety-approved clip, use the no-clip state (§5.8) instead.
- **Reduced-motion fallback for 3D:** replace animation with **still images of the pose** (caption: "Reduced motion: showing still frames."). On Pose detail, show the final pose still with step buttons ◀ ▶ that swap between **static key frames** (one per step, from `media.keyframes[].stillUrl`), with the step label announced. Orbit is disabled in still mode (or allowed only on user drag if a real-time 3D still render is used; default: disabled, still images only). No auto-play anywhere.
- Flash card front uses the still image. Flip becomes a 150 ms crossfade.
- Flow player uses stills with crossfades; timers still run (timers are not motion) but the countdown ring updates once per second without animation.
- Skeleton shimmer, parallax, and auto-rotate are disabled.

### 10.5 3D viewer screen-reader support
- Viewer container: `role="img"` with `aria-label` = "3D model of {English name} ({Sanskrit name}). {Wanda alt description}". Alt description comes from `media.altText` `[[WANDA: alt text]]`; fallback: "3D model of {English name} in the final pose."
- The `<canvas>` is `aria-hidden="true"`; the wrapper carries the label.
- Controls are real `<button>`s / `<input type="range">` with labels: "Play animation", "Pause animation", "Previous step", "Next step", "Playback speed", "Reset view", "Animation timeline".
- Step changes announce via polite live region: "Step 2 of 4: {step label}".
- A visually hidden text alternative lists the steps (the Steps section already provides this in reading order).
- Viewer is not required for any task: all pose information is available as text.

### 10.6 Study session
- Card is a `<button>` (front) with label "Show answer for this card".
- After flip, focus moves to the answer heading (`tabindex="-1"`) and a polite live region announces "{English name}. Rate your recall."
- After rating, announce "Rated {grade}. Next card." 
- Grade buttons: `aria-label="Again, review again in under 10 minutes"` etc.
- Session progress: `role="progressbar"` with `aria-valuenow/min/max` and `aria-valuetext="5 of 18 cards"`.

### 10.7 Other
- Heatmap cells are not individually tabbable; the heatmap is a `<figure>` with a summary ("Reviews over the last 12 weeks: practiced on 31 days") and a visually hidden table alternative.
- Language: Sanskrit names marked `lang="sa-Latn"` (transliteration).
- Timers in flows: remaining time is not announced every second; announce at pose change ("Next: {pose}") and at 10 s remaining optionally off by default.

---

## 11. Microcopy

**Voice:** calm, encouraging, plain. Short sentences. No guilt, no exclamation overload (at most one "!" on a celebration, preferably none). Never make health claims.

### 11.1 Buttons & labels
| Key | String |
|---|---|
| nav.home / nav.poses / nav.study / nav.progress / nav.flows | Home / Poses / Study / Progress / Flows |
| home.review | Review {n} poses (singular: "Review 1 pose") |
| home.learnNew | Learn new poses |
| home.browse | Browse poses |
| home.start5 | Start with 5 poses |
| study.showAnswer | Show answer |
| study.prompt | What's this pose? |
| study.tapHint | Tap to reveal |
| study.again / hard / good / easy | Again / Hard / Good / Easy |
| study.end | End session |
| study.endConfirm.title | End this session? |
| study.endConfirm.body | Your answers so far are saved. |
| study.endConfirm.confirm / cancel | End session / Keep studying |
| study.seePose | See full pose |
| study.undo | Undo |
| study.undoToast | Rated {grade}. |
| detail.noClip | Animation coming later. Showing a still image. |
| detail.reducedMotion | Reduced motion: showing still frames. |
| difficulty.1 / 2 / 3 | 1 · Foundational / 2 · Beginner / 3 · Gentle progression |
| detail.studyPose | Study this pose |
| detail.addToReview | Add to review |
| detail.suspend | Suspend from reviews |
| detail.resume | Resume reviews |
| detail.play / pause | Play / Pause |
| detail.resetView | Reset view |
| detail.speed | Speed |
| detail.rotateHint | Drag to rotate · Pinch to zoom |
| sections | Cues · Common mistakes · Modifications · Contraindications · Easier variations · Harder variations · Keyframes · Caution flags |
| progress.export | Export progress |
| progress.import | Import progress |
| settings.reset | Reset all progress |
| settings.resetConfirm.title | Reset all progress? |
| settings.resetConfirm.body | This clears your review history and streaks on this device. Export a backup first if you want to keep it. |
| settings.resetConfirm.confirm | Reset everything |
| import.preview | Backup from {date}: {n} poses studied, {streak}-day longest streak. |
| import.replace / merge | Replace my progress / Merge with my progress |
| flow.start / pause / resume / exit | Start flow / Pause / Resume / Exit |
| flow.transition | Moving into… |
| flow.holding | Holding |
| flow.complete | Flow complete |

### 11.2 Empty, loading, error
| Key | String |
|---|---|
| study.caughtUp.title | You're all caught up. |
| study.caughtUp.body | Next review: {relative time}. |
| study.newLimitReached | You've learned today's new poses. Nice work. |
| progress.empty.title | Your progress will show up here. |
| progress.empty.cta | Start your first session |
| library.noResults | No poses match "{query}". |
| library.clearFilters | Clear filters |
| loading.3d | Loading 3D… |
| loading.3dSlow | Taking a while. You can keep reading. |
| error.content | We couldn't load the poses. |
| error.retry | Try again |
| error.3d | 3D view unavailable. Showing a still image. |
| error.storage | Your progress can't be saved in this browser mode. You can still study. |
| error.save | Couldn't save that answer on this device. |
| error.import | That file isn't a progress backup from this app. |
| error.progressRead | We couldn't read your saved progress. |
| notFound.page | We couldn't find that page. |
| notFound.pose | We couldn't find that pose. |
| summary.title | Session complete |
| summary.body | You reviewed {n} poses. |
| summary.streak | {n}-day streak |
| summary.next | Next review: {n} poses {when} |
| streak.zero | Start a streak today |
| streak.active | {n}-day streak |

### 11.3 Home page copy (draft by Emma; claims-free, for Noah/Wanda review)

**First run**
- Headline: **Learn yoga poses, one card at a time.**
- Body: Short, calm review sessions with a 3D guide you can turn around to see every angle. A few minutes a day is enough.
- Primary button: **Start with 5 poses**
- Secondary link: **Browse poses**
- Safety line: Practice within your limits. **Read safety notes ›**

**Returning**
- Greeting: **Welcome back**
- Today card (due): **{n} poses due today** · button **Review {n} poses**
- Today card (none due): **You're all caught up for today.** · button **Learn new poses** or **Browse poses**
- Stats labels: **Learned** · **Mastered** · **Due**
- Row title: **Recently viewed** (or **Start here** for the curated set)
- Flows teaser (**product v1.1 only**): **Try a 10-minute flow** · sub: Move through a gentle sequence at your own pace. `[[WANDA: confirm flow descriptions]]`

**How it works (optional 3-item strip on first run, desktop only)**
1. **See the pose.** Watch a 3D guide move into each pose, and rotate it to look closer.
2. **Recall and reveal.** Try to name the pose, then flip the card.
3. **Review at the right time.** Rate how it went, and we'll bring it back when you're ready.

### 11.4 Onboarding coach-mark (first card)
"Try to name the pose, then tap the card to reveal. On a keyboard: Space flips, 1–4 rate."

### 11.5 Safety disclaimer — **Wanda owns this text**

Wanda has since written the safety disclaimer and site-wide safety rules in [`poses.md`](../../content/poses.md) §1–2. **Use Wanda's text verbatim from `poses.md` §1 as the source of truth.** Wanda's spec says to show it before the first practice and keep it accessible from every pose card and animation; the design follows that (§4.1, §5.3, §5.7).

My earlier draft is kept below only as a fallback if Wanda's text changes; it is superseded by `poses.md`.

> ⚠️ Earlier draft by Emma, superseded by `poses.md` §1.

**Short note (Home, Pose detail footer, flash-card back overflow):**
Practice within your limits. Read safety notes ›

**Earlier draft of full disclaimer:**
This website is for general educational purposes only and is not medical advice. Yoga may not be suitable for everyone. If you have a medical condition, an injury, are pregnant, or have any concerns about exercise, please consult a doctor or qualified healthcare professional before you begin. Move slowly and stay within a comfortable range. Stop right away if you feel pain, dizziness, shortness of breath, or discomfort. Never force a pose. You practice at your own risk.

---

## 12. Visual style system

Style board: [style-board.png](style-board.png) (palette, type samples, components, hi-fi flash-card mock).

**Mood:** calm, warm, natural, uncluttered. Warm paper background, deep ink text, a single sage-green accent, soft clay as a warm secondary. Rounded shapes, very soft shadows.

### 12.1 Color tokens (light theme, default)

Noah confirmed there are no existing brand colors; this palette stands.

| Token | Hex | Use | Contrast notes |
|---|---|---|---|
| `bg` | `#F7F4EE` | App background (warm paper) | ink on bg 13.5:1 |
| `surface` | `#FFFFFF` | Cards, sheets | |
| `surface-sunken` | `#EDE9E1` | Skeletons, segmented control track, heatmap empty | |
| `ink` | `#1F2A26` | Primary text | on bg 13.5:1 |
| `ink-muted` | `#5B6660` | Secondary text, Sanskrit names | on bg 5.44:1, on surface 5.98:1 |
| `border` | `#DCD6CB` | Decorative dividers only | |
| `border-strong` | `#7A827C` | Input/control boundaries | ≥ 3:1 on surface (UI) |
| `primary` | `#2F6B57` | Primary buttons, active nav, links | white on primary 6.25:1; primary on bg 5.69:1 |
| `primary-hover` | `#255646` | Hover/active primary | white on it 8.41:1 |
| `primary-soft` | `#E3EDE7` | Selected chips, soft highlights | ink on it 12.37:1; primary on it 5.22:1 |
| `accent` | `#C97B5A` | Decorative warm accent (illustrations, character mat accent) | decorative only, not for text |
| `accent-ink` | `#8A5A2B` | Warm text accent if needed | on bg 5.35:1 |
| `grade-again` | `#9C4A3C` | Again button | white text 6.07:1 |
| `grade-hard` | `#8A5A2B` | Hard button | white text 5.9:1 |
| `grade-good` | `#2F6B57` | Good button | white text 6.25:1 |
| `grade-easy` | `#3D6B8A` | Easy button | white text 5.72:1 |
| `caution-bg` | `#FBEFD9` | Cautions card background | |
| `caution-ink` | `#7A4B12` | Cautions text/icon | on caution-bg 6.49:1 |
| `danger` | `#9C4A3C` | Destructive actions | white 6.07:1 |
| `focus` | `#1F5FA8` | Focus ring | ≥ 3:1 on bg and surface |
| `heat-0` | `#EDE9E1` | Heatmap: 0 reviews | |
| `heat-1` | `#CFE0D6` | 1–4 | |
| `heat-2` | `#9CC3B0` | 5–9 | |
| `heat-3` | `#5F9A80` | 10–19 | |
| `heat-4` | `#2F6B57` | 20+ | |

Mastery dots: New `#7A827C` (hollow ring), Learning `#8A5A2B`, Learned `#3D6B8A`, Mastered `#2F6B57` (filled + check). Always paired with a text label where space allows; in tiles, expose the label to screen readers.

**Dark theme — optional in v1, only if cheap.** Implement by overriding the same CSS custom properties inside `@media (prefers-color-scheme: dark)` and setting `color-scheme: light dark`. Follow the system setting live; no manual toggle. Use `on-primary` for text and icons on primary, grade, and filled destructive buttons (white in the light theme, `#1C2421` in dark). In dark mode, keep the 3D scene and pre-rendered stills on their existing light studio background so the figure and stills remain consistent. Replace light shadows with 1px `border` on dark cards. Mastery dots in dark mode use `border-strong` (new), `grade-hard` (learning), `grade-easy` (learned), and `primary` (mastered), always with text labels. If the theme is too costly for v1, ship light only.

| Token | Dark hex | Contrast (AA-checked) |
|---|---|---|
| `bg` | `#1C2421` | ink on bg: 12.35:1; ink-muted on bg: 7.48:1 |
| `surface` | `#242E2A` | ink on surface: 10.90:1; ink-muted on surface: 6.61:1 |
| `surface-sunken` | `#151C19` | ink on surface-sunken: 13.49:1; ink-muted on surface-sunken: 8.17:1 |
| `ink` | `#DDE5DF` | ink on surface: 10.90:1 |
| `ink-muted` | `#A9B5AE` | ink-muted on surface: 6.61:1 |
| `border` | `#3A4741` | Decorative divider |
| `border-strong` | `#8A968E` | border-strong on surface: 4.56:1; border-strong on bg: 5.16:1 |
| `primary` | `#7FBFA6` | primary on bg: 7.48:1; primary on surface: 6.61:1 |
| `primary-hover` | `#9AD0BA` | on-primary on primary-hover: 9.15:1 |
| `on-primary` | `#1C2421` | on-primary on primary: 7.48:1 |
| `primary-soft` | `#2D4038` | primary on primary-soft: 5.21:1; ink on primary-soft: 8.59:1 |
| `grade-again` | `#F0A99C` | on-primary on grade-again: 8.20:1 |
| `grade-hard` | `#E3C28A` | on-primary on grade-hard: 9.33:1 |
| `grade-good` | `#7FBFA6` | on-primary on grade-good: 7.48:1 |
| `grade-easy` | `#9CC5E0` | on-primary on grade-easy: 8.67:1 |
| `caution-bg` | `#3D3220` | caution-ink on caution-bg: 8.85:1 |
| `caution-ink` | `#F2D5A5` | caution-ink on caution-bg: 8.85:1 |
| `danger` | `#F0A99C` | danger on surface: 7.24:1; on-primary on danger: 8.20:1 |
| `focus` | `#9CC8FF` | focus on bg: 9.16:1; focus on surface: 8.08:1 |
| `heat-0` | `#2D3833` | Sequential heatmap step; values also available as text |
| `heat-1` | `#35594B` | Sequential heatmap step; values also available as text |
| `heat-2` | `#477D66` | Sequential heatmap step; values also available as text |
| `heat-3` | `#5FA287` | Sequential heatmap step; values also available as text |
| `heat-4` | `#9AD0BA` | Sequential heatmap step; values also available as text |

### 12.2 Typography
Free Google Fonts, self-hosted with `@fontsource-variable/fraunces` and `@fontsource-variable/nunito-sans` (both SIL Open Font License).

- **Display / headings:** **Fraunces** (soft, warm serif). Use optical size; weight 500–600.
- **UI / body:** **Nunito Sans** (rounded, friendly sans). Weights 400, 600, 700.
- Sanskrit names: Nunito Sans italic, `ink-muted`.

| Style | Font | Size / line-height (mobile → desktop) | Weight |
|---|---|---|---|
| Display | Fraunces | 32/38 → 44/50 | 600 |
| H1 | Fraunces | 26/32 → 32/38 | 600 |
| H2 | Fraunces | 22/28 → 24/30 | 600 |
| H3 | Nunito Sans | 18/24 | 700 |
| Body | Nunito Sans | 16/24 | 400 |
| Body small | Nunito Sans | 14/20 | 400 |
| Label / button | Nunito Sans | 16/20 | 700 |
| Caption | Nunito Sans | 12/16 | 600 |
| Stat number | Fraunces | 32/36 → 40/44 | 600 |

Body minimum 16px on mobile inputs to avoid iOS zoom.

### 12.3 Spacing scale (4px base)
`space-1` 4 · `space-2` 8 · `space-3` 12 · `space-4` 16 · `space-5` 24 · `space-6` 32 · `space-7` 48 · `space-8` 64.

### 12.4 Radii
`radius-sm` 8 (chips inner, inputs) · `radius-md` 12 (buttons) · `radius-lg` 20 (cards) · `radius-xl` 28 (flash card, viewer frame) · `radius-full` 999 (pills, chips).

### 12.5 Shadows (soft, warm-tinted)
- `shadow-1` (cards): `0 1px 2px rgba(31,42,38,0.06), 0 2px 8px rgba(31,42,38,0.05)`
- `shadow-2` (flash card, popovers): `0 4px 12px rgba(31,42,38,0.08), 0 12px 32px rgba(31,42,38,0.08)`
- `shadow-3` (dialogs): `0 12px 40px rgba(31,42,38,0.16)`
- Bottom tab bar: top border 1px `border` + `0 -2px 12px rgba(31,42,38,0.04)`.

### 12.6 Iconography
**Lucide** (`lucide-react`), 1.75px stroke, rounded caps. Sizes 20 (inline), 24 (nav/controls). Suggested: Home `house`, Poses `person-standing`, Study `layers`, Progress `chart-no-axes-column`, Flows `list-ordered`, Settings `settings`, streak `flame`, play `play`, pause `pause`, reset `rotate-ccw`, prev/next step `chevron-left`/`chevron-right`, cautions `triangle-alert`, search `search`, close `x`, back `arrow-left`, export `download`, import `upload`. Icon-only buttons always have `aria-label`.

### 12.7 Motion guidelines
| Motion | Duration | Easing |
|---|---|---|
| Button press / hover color | 120 ms | ease-out |
| Card flip | 300 ms | cubic-bezier(0.2, 0.8, 0.2, 1) |
| Next card enters | 200 ms | ease-out, slide up 8px + fade |
| Sheet / dialog | 240 ms | ease-out |
| Progress bar fill | 300 ms | ease-out |
| 3D camera reset | 400 ms | ease-in-out |
| Page transitions | none (instant) | — |

No bouncing, no confetti. Celebration is a gentle check-mark fade on the summary. Reduced motion: all durations ≤ 150 ms opacity only; see §10.4.

---

## 13. 3D scene & character art direction

### 13.1 Scene feel
Quiet studio. The figure is the only subject; nothing competes with it.

| Element | Spec |
|---|---|
| **Background** | Vertical gradient inside the canvas: top `#F3EFE7` → bottom `#E6EFE9` (warm paper to pale sage). Implemented as a drei `<GradientTexture>` on a background plane or `scene.background` texture. Viewer frame has `radius-xl` and clips the canvas. |
| **Floor** | Matte circular floor disc, color `#E9E4DA`, roughness 1, receiving shadow; fades into background (large radius, or radial alpha fade). Optional thin round yoga-mat shape under the figure, color `#D9CDBB`, only for standing/floor poses if it helps ground the figure. |
| **Key light** | Directional, warm white `#FFF6EA`, intensity ≈ 2.0, position front-left-above, e.g. [3, 5, 4], casts soft shadow. |
| **Fill light** | Hemisphere light: sky `#FFFFFF`, ground `#D8D2C6`, intensity ≈ 0.8. |
| **Rim light** | Directional, cool `#E6F0FF`, intensity ≈ 0.6, from back-right [−3, 3, −4], no shadow. Separates the figure from the background. |
| **Environment** | drei `<Environment>` optional; if used, a neutral studio preset at low intensity (≤ 0.4). Avoid colored HDRIs. |
| **Shadows** | Soft contact shadow under the figure: drei `<ContactShadows>` opacity ≈ 0.35, blur ≈ 2.4, scale ≈ 6, color `#3A3A34`. Prefer contact shadows over shadow maps for mobile performance; if shadow maps are used, 1024² max. |
| **Tone mapping** | `ACESFilmicToneMapping`, exposure 1.0. Output color space sRGB. |
| **Anti-aliasing** | `antialias: true`; DPR clamped to `[1, 2]`. |
| **Props** | None in v1, except optional mat, block, or strap later if Wanda's content references them (open question). |

### 13.2 Camera defaults
- Perspective camera, **FOV 35°** (flattering, low distortion).
- Default **3/4 front view**: azimuth **35°** from the figure's facing direction, elevation **12°**.
- Target: the figure's visual center (around pelvis/chest height, computed from the bounding box center).
- Distance: fit the whole figure plus ~12% padding in the viewer frame, computed per pose from the posed bounding box (`drei` `Bounds` or manual). Typical 3.2–4.5 m for a 1.7 m figure.
- Per-pose overrides in content (`media.camera`) for poses where the default hides key alignment, e.g. side view (azimuth 90°) for forward folds, rear 3/4 (azimuth 215°) for twists. Content/animation owner sets these; defaults apply when absent.
- Orbit limits: polar angle 30°–100° from vertical; zoom 0.6×–1.8× of default distance; damping on (`enableDamping`, factor 0.08).
- Study card front uses the same camera as detail, but orbit is allowed only horizontally-ish; keep defaults.

### 13.3 Character art direction

Concept: [character-concept.png](character-concept.png) (free SVG illustration, direction reference only).
**One neutral, approachable, stylized figure** used for every pose: the **Quaternius CC0 mannequin**, recolored to our greige body and sage outfit. No Mixamo assets.

- **Proportions:** realistic-but-simplified adult human, neutral/androgynous body shape, about 7.5 heads tall. Not muscular, not thin-idealized; a friendly "average" build.
- **Face:** minimal. No realistic facial features: no eyes, nose detail, or mouth; at most a very subtle brow/nose plane so the head's facing direction is readable. Alternatively a smooth featureless head. Bald or simple sculpted hair cap, no hairstyle detail.
- **Skin/material:** soft matte (MeshStandardMaterial, roughness 0.75–0.9, metalness 0). Skin tone a warm neutral greige, `#D8CBBF`, so it reads as a mannequin rather than a specific person.
- **Outfit:** fitted, neutral, matte. Sleeveless top or fitted tee + fitted shorts/leggings ending above the knee, so shoulders, elbows, hips, knees, and ankles are visible for alignment. Outfit color `#5E7F73` (muted sage) with a thin `#C97B5A` accent trim optional. No logos, no patterns, no loose cloth (cloth hides joints and adds simulation cost).
- **Hands/feet:** simple, fingers can be simplified/merged if poly budget requires, but feet must show toe direction.
- **Silhouette readability:** joints should read clearly from any angle; avoid dark outfit on dark background.

### 13.4 Technical budget & rig
| Item | Requirement |
|---|---|
| Format | glTF 2.0 binary (.glb). **Compress with Meshopt (`EXT_meshopt_compression`) using `gltfpack`**, e.g. `gltfpack -cc -i input.glb -o output.glb`. Load with three.js `GLTFLoader` + `MeshoptDecoder`. Check that compression and any simplification preserve the skin, bone names, and animation tracks. Textures ≤ 1024² (prefer none: flat material colors). |
| Poly budget | **≤ 25k triangles** for the character (target 12–20k). Whole scene ≤ 30k. |
| File size | Character GLB ≤ 1.5 MB compressed; each pose animation clip ≤ 300 KB (or all clips in one GLB ≤ 3 MB total). |
| Draw calls | ≤ 10 per frame. |
| Rig | **The Quaternius character's existing humanoid rig.** Keep its original bone names stable; do not rename them to another convention. Required joints: hips/pelvis, spine, chest, neck, head, and left/right shoulders, upper arms, forearms, hands, upper legs, lower legs, feet, toes. Fingers optional. Max 4 bone influences per vertex. |
| Root motion | In-place or authored root motion allowed, but the figure must stay centered in frame; camera target may follow hips if the pose travels. |
| Animation | Skeletal clips (no morph targets needed). 30 fps sampling is enough. |
| Performance target | 60 fps on a mid-range phone (e.g. 2021-era Android), ≥ 30 fps minimum. Pause rendering when tab hidden; use `frameloop="demand"` when paused and not orbiting. |

### 13.5 Animation clips & naming
**Production pipeline (decided):**
1. **A placeholder mannequin ships first.** Use it for early builds and pipeline testing. Production only plays safety-approved clips; poses without one show the no-clip state (§5.8).
2. **Real clips are hand-keyed in Blender by a headless `bpy` script**, driven by Wanda's `keyframes` and their durations/hold times (`poses.md` §3). Use smooth ease-in and ease-out, and match the connecting frames between entrance, hold, and exit.
3. **Rokoko/DeepMotion capture** is used only if a specific pose needs it.
4. Export GLB from Blender, then compress with `gltfpack`. Every clip, including mirrored and modification versions, needs Wanda's safety approval before `animationStatus` becomes `approved`.

**Playback approach (decided): entrance, then breathing hold.** Each pose plays its **enter** clip once to move into the pose, then seamlessly switches to a looping **hold** clip with subtle, continuous breathing.

```
pose__<poseId>__enter     # plays once: starting position → held pose; clamp on the last frame
pose__<poseId>__hold      # seamless loop: subtle continuous inhale/exhale breathing in the held pose
pose__<poseId>__exit      # optional in v1; held pose → starting/neutral position; used by product v1.1 flows
pose__<poseId>__enter__left   # separate mirrored clips for one-sided poses;
pose__<poseId>__hold__left    # also __exit__left if an exit clip exists
transition__<fromPoseId>__<toPoseId>   # product v1.1 only: optional direct flow transition
idle__standing            # neutral starting position / idle
```

- `poseId` is the kebab-case id from content (e.g. `pose__warrior-ii__enter`).
- **Building the clips:** split Wanda's `keyframes` by phase. Start and entry frames go into **enter**; the held-pose frame defines **hold**, whose duration follows Wanda's hold time; exit frames go into **exit**. Use smooth ease-in and ease-out.
- **Matching seams:** the last frame of **enter** exactly matches the first and last frames of **hold**. **exit**, if present, starts on that same pose and returns to the starting position. Do not loop back from the end of the entrance by snapping.
- **Pose detail:** auto-play **enter** once, then repeat **hold** until the user pauses or leaves. This viewer loop is a visual demonstration; Wanda's written hold guidance still applies to practice. Never show breath-retention cues.
- **Pause / speed / timeline:** pause and speed apply to both clips. The timeline shows **enter** followed by one **hold** cycle, with keyframe ticks; during the looping hold the playhead repeats within the hold segment. Restarting from the beginning plays **enter** again.
- **Flash cards:** show the held pose with the **hold** loop on both sides, without replaying the entrance.
- **Reduced motion:** do not play either clip; show still frames (§10.4).
- **Approval:** approve **enter**, **hold**, and any exit or mirrored clips as one set. If **enter** or **hold** is missing or unapproved, show the no-clip state (§5.8).
- **Keyframes:** each keyframe stores `clip` and `time`, where `time` is seconds from the start of that clip. Step buttons seek to those times.

### 13.6 Free character sources & license notes
Verify licenses at download time and record the source + license in Settings → Credits.

| Option | Fit | License notes |
|---|---|---|
| **Quaternius CC0 mannequin** — **decided** | Use the Quaternius mannequin and its rig. Recolor to a greige body `#D8CBBF` and sage outfit `#5E7F73`. Remove or simplify any facial detail, hair, or loose clothing so it matches §13.3. | **CC0** (public domain): free for commercial and non-commercial use, no attribution required, no account sign-in. Source: Quaternius, https://quaternius.com. Related pack: https://quaternius.itch.io/universal-base-characters. |
| **Custom simple stylized mannequin** in Blender — development placeholder | Simple placeholder mannequin for the first builds of the viewer and study screens. | Owned by the project. Rig or build it in Blender without Mixamo. |
| ~~Mixamo~~ | **Not used.** | Requires Adobe sign-in to download. |
| ~~Ready Player Me~~ | **Not used.** | Services discontinued Jan 31, 2026. |

Keep the character in a single `character.glb` so the placeholder can be swapped for the final Quaternius character.

### 13.7 Still images
Each published pose needs stills for thumbnails and posters: `thumbnailUrl` (square, 512²) and `posterUrl` (held pose, 1024²). Poses with approved clips also need one still per keyframe for reduced motion. Render them with the same camera and lighting to WebP, so stills and 3D match. Store under `/public/poses/<poseId>/`. **Every published pose ships with a poster and thumbnail at launch**, including poses without a clip; render those from Wanda's held-pose keyframe and have Wanda review the still.

---

## 14. Pose content data schema

Content lives in `/content/poses.json` (array of up to 36 `Pose` objects; only `contentStatus: "finished"` poses are published) and, in product v1.1, `/content/flows.json`. **The content source is [`poses.md`](../../content/poses.md), and `poses.json` keeps Wanda's field names exactly.** Fields marked **W** come from Wanda. Fields marked **A** are filled by the animation/3D pipeline. Fields marked **E** are engineering/design.

```ts
// content/types.ts

/** 1 = foundational; 2 = beginner with more balance, strength, or mobility;
 *  3 = optional harder variation that remains gentle and safe. */
export type Difficulty = 1 | 2 | 3;

export type PoseCategory =
  | "standing" | "balance" | "seated" | "kneeling" | "prone" | "supine"
  | "twist" | "hip-opener" | "backbend" | "forward-fold" | "rest";

/** Values and badge wording: poses.md §2, "Caution flag vocabulary". */
export type CautionFlag =
  | "head-below-heart" | "arms-overhead" | "mild-inversion"
  | "prone-pregnancy" | "supine-pregnancy" | "pregnancy-modify"
  | "knee-load" | "wrist-load" | "shoulder-load" | "hip-load"
  | "backbend" | "twist" | "balance";

export interface Keyframe {
  /** Duration in seconds: movement into this keyframe plus time spent there. */
  durationSec: number;          // W
  /** Wanda's full keyframe text, including breath labels. */
  description: string;          // W
  /** Short UI label derived from the phase: Start, Entry, Pose, Exit. */
  label: string;                // W/E
  /** Seconds from the start of the phase clip, derived from durations. */
  clip: "enter" | "hold" | "exit"; // A/E
  time: number;                 // A/E
  /** Still image for reduced-motion mode. */
  stillUrl?: string;            // A
}

export interface CameraPreset {
  /** Degrees. 0 = facing the figure's front; 35 = default 3/4 front. */
  azimuthDeg: number;
  /** Degrees above horizontal. Default 12. */
  elevationDeg: number;
  distance?: number;
  target?: [number, number, number];
}

export interface PoseMedia {
  /** Only "approved" may play. All other values show the no-clip state (§5.8). */
  animationStatus: "none" | "draft" | "pending-review" | "approved"; // A + W approval
  /** Meshopt-compressed GLB containing this pose's clips. */
  animationUrl?: string;        // A
  clips?: {
    enter: string;              // A e.g. "pose__warrior-ii__enter"
    hold: string;               // A e.g. "pose__warrior-ii__hold"
    exit?: string;              // A
    enterLeft?: string;         // A mirrored left side
    holdLeft?: string;          // A
    exitLeft?: string;          // A
  };
  thumbnailUrl: string;         // A required for every published pose
  posterUrl: string;            // A required for every published pose; held pose
  camera?: CameraPreset;        // A
  /** Screen-reader description of the pose as shown. */
  altText?: string;             // W
}

export interface Pose {
  id: string;                            // W kebab-case, stable, e.g. "mountain-pose"
  english_name: string;                  // W
  sanskrit_name: string;                 // W IAST diacritics
  sanskrit_ascii: string;                // W plain ASCII, used for search
  category: [PoseCategory] | [PoseCategory, PoseCategory]; // W primary, optional secondary
  difficulty: Difficulty;                // W
  cues: string[];                        // W 3–5
  common_mistakes: string[];             // W 2–4
  modifications: string[];               // W 1–2
  contraindications: string[];           // W
  easier: string[];                      // W 1–3 pose ids
  harder: string[];                      // W 1–3 pose ids
  keyframes: Keyframe[];                 // W 3–5: entry, held pose, exit
  caution_flags: CautionFlag[];          // W "none" in poses.md becomes []
  contentStatus: "draft" | "finished";   // W only finished poses are published
  order: number;                         // E default: order in poses.md
  featured?: boolean;                    // E/W optional starter set
  media: PoseMedia;                      // A
}

export interface FlowStep {
  poseId: string;                // W
  side?: "left" | "right";       // W
  transitionSec: number;         // W
  holdSec: number;               // W
}

export interface Flow {
  id: string;                    // E
  name: string;                  // W
  description: string;           // W
  difficulty: Difficulty;        // W
  steps: FlowStep[];             // W
}
```

**Flash-card back:** show the first 3 `cues`. Flow player cue: show the first cue. There is no separate summary or benefits field.

**Validation:** build-time check (e.g. `zod`) for required fields, between 1 and 36 published finished poses, id uniqueness, field counts above, allowed categories and caution flags, and keyframe times ascending within each clip. Exclude draft poses from routes, library, search, counts, and study queues. Omit `easier` / `harder` links to unpublished poses. If `media.animationStatus` is `"approved"` but the clip is missing, fail the build or treat the pose as no-clip; never play an unapproved clip.

### 14.1 Content rules from `poses.md`
- Flows: Wanda defines a safe beginner-flow list, sequencing rules, and allowed transitions (`poses.md` §4–5); the flow player must follow those rules.
- Every movement and pose hold has continuous-breathing labels, so the keyframe label area must fit a breath label such as "(inhale)".
- Flash-card animation previews, if used, are shortened versions; extending holds must not override short-hold cautions.

---

## 15. SRS & progress data model

### 15.1 Storage
- **IndexedDB via `idb`** database `yoga-pose-trainer`, version 1:
  - store `cards`, key `poseId`
  - store `reviewLog`, key auto-increment `id`, index `reviewedAt`, index `poseId`
  - store `dailyStats`, key `date` (`YYYY-MM-DD`, local time)
  - store `meta`, key `key` (schema version, onboardedAt, streak cache)
- **localStorage** key `ypt.settings` for settings (small, synchronous).
- If IndexedDB is unavailable or fails to open, fall back to localStorage for all stores (key `ypt.fallback`). On a later launch where IndexedDB works and localStorage holds fallback data, migrate that data into IndexedDB and remove the fallback key after a successful write. If both fail, run in memory and show the storage banner.

### 15.2 Types
```ts
export type Grade = "again" | "hard" | "good" | "easy";
export type CardState = "new" | "learning" | "review" | "relearning";

export interface SrsCard {
  poseId: string;
  state: CardState;
  /** Index into learning/relearning steps while in learning states. */
  stepIndex: number;
  /** SM-2 ease factor, min 1.3, default 2.5. */
  ease: number;
  /** Current review interval in days (0 while learning). */
  intervalDays: number;
  /** ISO timestamp when the card is next due. */
  dueAt: string;
  reps: number;
  lapses: number;
  suspended: boolean;
  lastReviewedAt?: string;
  introducedAt?: string;
}

export interface ReviewLogEntry {
  id?: number;
  poseId: string;
  reviewedAt: string;       // ISO
  grade: Grade;
  prevState: CardState;
  nextState: CardState;
  prevIntervalDays: number;
  nextIntervalDays: number;
  elapsedMs: number;        // time from card shown to rating
  sessionId: string;
}

export interface DailyStats {
  date: string;             // local YYYY-MM-DD
  reviews: number;
  newIntroduced: number;
  sessionsCompleted: number;
}

export interface Settings {
  newPerDay: number;        // default 5
  maxPerSession: number;    // default 40
  motion: "system" | "reduce" | "animate"; // default "system"
  show3dOnCards: boolean;   // default true
  coachMarkSeen: boolean;
}

export interface ProgressExport {
  app: "yoga-pose-trainer";
  schemaVersion: 1;
  exportedAt: string;
  cards: SrsCard[];
  reviewLog: ReviewLogEntry[];
  dailyStats: DailyStats[];
  settings: Settings;
  meta: { onboardedAt?: string };
}
```

### 15.3 Scheduler (SM-2 variant, Anki-like) — decided for v1
Constants:
- Learning steps: **1 min, 10 min**. Relearning steps: **10 min**.
- Graduating interval (Good on last learning step): **1 day**. Easy from new/learning: **4 days**.
- Starting ease **2.5**, minimum **1.3**.
- Day boundary: local midnight. A "day" interval schedules at the next local day boundary + (interval − 1) days, so cards become due at the start of the day.

Transitions:
| State | Again | Hard | Good | Easy |
|---|---|---|---|---|
| new / learning | back to step 0 (1 min) | repeat current step (same delay) | advance a step; after last step → review, 1 day | → review, 4 days |
| review | lapse: lapses+1, ease −0.20, → relearning (10 min); after relearning, interval = max(1, round(prev × 0.5)) | interval = prev × 1.2, ease −0.15 | interval = prev × ease | interval = prev × ease × 1.3, ease +0.15 |
| relearning | back to relearning step start | repeat step | → review with post-lapse interval | → review with post-lapse interval + 1 day |

Intervals are rounded to whole days, minimum previous + 1 day, maximum 365 days. Fuzz ±5% for intervals ≥ 3 days (optional).

### 15.4 Interval preview
Before showing the back, compute the four possible outcomes without saving, and format: under 60 min → "{m} min" (e.g. "1 min", "10 min"), days < 21 → "{d} d", < 60 → "{w} wk", else "{mo} mo".

### 15.5 Mastery definitions
| Label | Rule |
|---|---|
| **New** | Card never reviewed (state `new`). |
| **Learning** | state `learning` or `relearning`, or review state with interval < 7 days. |
| **Learned** | review state, interval ≥ 7 and < 21 days. |
| **Mastered** | review state, interval ≥ 21 days. |
| **Due** | not suspended, `dueAt ≤ now`, and not new. |
| Mastery % (bar) | `min(100, round(intervalDays / 21 × 100))` for review cards; learning = 10; new = 0. |

### 15.6 Streaks
- A day counts as practiced if `dailyStats.reviews ≥ 1` (any rating) or, from product v1.1, a flow was completed (open question for Wanda).
- **Current streak:** consecutive practiced days ending today, or ending yesterday if today has no practice yet (so the streak isn't shown as broken during the day).
- **Longest streak:** max run in `dailyStats`.
- Computed in the user's local time zone at render time.

### 15.7 Export / import
- Export file name `yoga-progress-YYYY-MM-DD.json`, contents `ProgressExport`.
- Import validates `app` and `schemaVersion`; rejects otherwise.
- **Replace:** overwrite all stores. **Merge:** per card keep the one with the later `lastReviewedAt`; union review logs de-duplicated by (`poseId`, `reviewedAt`); recompute dailyStats from the merged log; settings: keep local.

---

## 16. Acceptance criteria

### Global
- [ ] Works on latest Chrome, Safari, Firefox, Edge; iOS Safari and Android Chrome.
- [ ] No login or account UI anywhere; no network calls except static assets.
- [ ] Progress persists across reloads and browser restarts on the same browser, using `idb`, and also when IndexedDB is unavailable (localStorage fallback).
- [ ] Every finished pose from `poses.md` (up to 36) is available as a flash card at launch; unfinished poses are not published.
- [ ] v1 navigation and Home show no Flows entries; Flow player is reserved for product v1.1.
- [ ] If the optional dark theme is included, it follows `prefers-color-scheme` and uses the dark tokens in §12.1.
- [ ] 3D assets are Meshopt-compressed with `gltfpack` and use the Quaternius CC0 mannequin (or the development placeholder); no Mixamo assets.
- [ ] No service worker or PWA manifest is installed in v1.
- [ ] Lighthouse accessibility ≥ 95 on Home, Library, Detail, Study.
- [ ] All text/background pairs meet WCAG AA (§12.1).
- [ ] Every interactive element reachable and operable by keyboard with visible focus.
- [ ] Layout usable at 320px width and at 200% zoom.
- [ ] 3D bundle is lazy-loaded; initial JS for Home ≤ 200 KB gzipped (excluding 3D).

### Home
- [ ] First visit shows the welcome card with "Start with 5 poses" and "Browse poses".
- [ ] "Start with 5 poses" opens a study session of up to 5 new poses and dismisses the welcome card permanently.
- [ ] Returning visit shows due count, streak, Learned/Mastered/Due tiles.
- [ ] Due count of 0 shows the caught-up variant.
- [ ] Short safety note links to the full disclaimer.

### Library
- [ ] Search matches `english_name`, `sanskrit_name` (with or without diacritics), and `sanskrit_ascii`.
- [ ] Difficulty filter and badges use 1 · Foundational, 2 · Beginner, 3 · Gentle progression.
- [ ] Filters are reflected in the URL and restored on back navigation.
- [ ] Grid shows 2/3/4/5 columns at the specified breakpoints.
- [ ] No-results state shows the query and a "Clear filters" action.

### Pose detail
- [ ] Viewer shows poster still while loading, then the 3D figure.
- [ ] Plays **enter** once, then seamlessly loops **hold** with continuous breathing; pause and speed work in both clips.
- [ ] Orbit by drag/touch, zoom by pinch/wheel within clamps; reset view restores the pose's default camera.
- [ ] Step ◀ ▶ jump to keyframes; label shows "Step n of m".
- [ ] Speed 0.25× / 0.5× / 1× applies to playback.
- [ ] Title block shows `english_name`, `sanskrit_name`, `category`, `difficulty`.
- [ ] Content sections render Wanda's fields in order: Cues, Common mistakes, Modifications, Contraindications, Easier variations, Harder variations, Keyframes, Caution flags; empty sections are hidden.
- [ ] Caution badges appear directly below the viewer in every viewer state.
- [ ] Contraindications render in the caution card style and are always expanded.
- [ ] A pose without a safety-approved clip shows the poster still and "Animation coming later. Showing a still image."; all viewer controls are hidden and no unapproved clip loads.
- [ ] "Study this pose" opens `/study?pose=:id`.
- [ ] Reduced motion: still frames with step navigation, no auto-play.
- [ ] WebGL failure: still image + "3D view unavailable" caption; rest of page works.
- [ ] Viewer has the screen-reader label from §10.5.

### Study session
- [ ] Front shows the pose visual and "What's this pose?"; no names visible.
- [ ] Tap card, "Show answer", Space, or Enter flips to the back.
- [ ] Back shows English name, Sanskrit name, up to 3 cues, category and difficulty chips, caution badges, "See full pose".
- [ ] Cards for poses without a safety-approved clip show a still image and the same subtle note on front and back, and can be flipped and rated normally.
- [ ] Four grade buttons show the next interval preview; keys 1–4 grade.
- [ ] Ratings update the card per §15.3 and append a review log entry.
- [ ] After rating, the toast and the top-bar Undo button restore the last rating; Z and Ctrl/Cmd+Z do the same.
- [ ] Undo restores card SRS state, queue, progress, daily stats, and review log; it works only once until the next rating, including after the final card.
- [ ] Again cards reappear later in the same session.
- [ ] Progress bar and "n / total" update correctly.
- [ ] Session ends with the summary; streak updates.
- [ ] Nothing-due state as specified.
- [ ] Tab bar hidden during session; ✕ ends session with confirmation if ≥ 1 card shown.
- [ ] Reduced motion: crossfade instead of flip; still image instead of 3D.
- [ ] Focus and announcements behave per §10.6.

### Progress
- [ ] Shows current and longest streak and the current-week dots.
- [ ] Shows Due, New, Learned, Mastered counts matching §15.5.
- [ ] Heatmap shows 12 weeks on mobile, 26 on desktop, with 5 levels and accessible summary.
- [ ] Per-pose mastery list sortable and filterable; row opens pose detail.
- [ ] Empty state before any review.

### Flow player (product v1.1)
- [ ] Plays steps in order with transition and hold timers; countdown visible.
- [ ] Pause/resume, previous, next, exit work by touch and keyboard.
- [ ] Completion screen shown at the end.
- [ ] Reduced motion uses stills.
- [ ] Does not alter SRS scheduling.

### Settings & data
- [ ] New-per-day and motion settings persist and take effect.
- [ ] Export downloads a valid `ProgressExport` JSON.
- [ ] Import validates, previews, and applies Replace or Merge per §15.7.
- [ ] Reset clears progress after confirmation.
- [ ] Full disclaimer and credits visible.

---

## 17. Open questions

**For Wanda**
1. Confirm the short-note wording ("Practice within your limits. Read safety notes ›") and the one-time "I understand" acknowledgement of the `poses.md` §1 disclaimer.
2. Difficulty labels for 1 / 2 / 3 ("1 · Foundational", "2 · Beginner", "3 · Gentle progression"): OK?
3. Should Home use a curated starter/featured set, or the first six poses in `poses.md` order?
4. Should flows (product v1.1) count toward streaks?
5. Alt text for each pose's 3D view and still images.
6. Short badge labels for each caution flag, for the compact strip below the viewer and on flash cards.
7. Which poses and clips will have safety-approved animations at launch, and which still images need approval for poses without clips?
8. Any props (blocks, straps, chairs, walls) that must be shown in 3D?

---

## 18. Asset index

Design images are in this folder (`docs/design/`). Wanda's content is in [content/poses.md](../../content/poses.md).

| File | Description |
|---|---|
| `ux.md` | This spec (ASCII wireframes inline in §5). |
| `../../content/poses.md` | Wanda's content and safety spec (not authored by design). |
| `wireframe-flashcard-front-mobile.svg/.png` | Flash card front, mobile |
| `wireframe-flashcard-back-mobile.svg/.png` | Flash card back, mobile |
| `wireframe-flashcard-front-desktop.svg/.png` | Flash card front, desktop |
| `wireframe-flashcard-back-desktop.svg/.png` | Flash card back, desktop |
| `wireframe-pose-detail-mobile.svg/.png` | Pose detail, mobile |
| `wireframe-pose-detail-desktop.svg/.png` | Pose detail, desktop |
| `wireframe-progress-mobile.svg/.png` | Progress, mobile |
| `wireframe-progress-desktop.svg/.png` | Progress, desktop |
| `style-board.png` | Palette, type, components, hi-fi flash card mock |
| `character-concept.svg/.png` | 3D character concept (free SVG illustration) |

