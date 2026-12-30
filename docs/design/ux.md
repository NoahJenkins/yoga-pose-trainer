# Yoga Pose Trainer: UX & Visual Design Spec (v1, pre-factory)

| | |
|---|---|
| **Owner (design)** | Emma · Creative Director |
| **Engineering lead** | Jarvis · Lead Engineer (hands off to the software factory) |
| **Pose content & safety** | Wanda · Health & Fitness |
| **Status** | First draft for review, Dec 30, 2026 |
| **Stack (v1)** | React + Vite + TypeScript, react-three-fiber / three.js / @react-three/drei, free static hosting. **No accounts.** All progress lives in the browser. |

> **Content boundary.** Pose instructions, cues, benefits, modifications, cautions, and any health claims belong to Wanda. This spec only defines **where** that content goes (slots marked `[[WANDA: …]]`) and its **shape** (schema in §14). Example pose names in wireframes (e.g. "Warrior II") are labels for layout only, not content.

---

## Contents
1. Goals, audience, principles
2. Scope & technical constraints (v1)
3. Sitemap & routes
4. User flows
5. Screen specs (Home, Library, Pose detail, Study session, Progress, Flow player, Settings/Data)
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

**Product.** A free website that teaches yoga poses through (a) pose flash cards scheduled with spaced repetition, (b) an interactive 3D animation of each pose in the browser, and (c) progress tracking. A flow player (a sequence of poses with timers) is a nice-to-have.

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
| Hosting | Any free static host (e.g. Cloudflare Pages, GitHub Pages, Vercel static). No server functions required. |
| Auth | **None.** No accounts, no login UI. |
| Persistence | Browser storage. **IndexedDB** (via the small `idb` library or Dexie) for SRS cards and review log; **localStorage** for small settings. See §15. |
| Data portability | **Export / import progress as a JSON file** (nice touch, strongly recommended; it is the only backup without accounts). |
| 3D | `three`, `@react-three/fiber`, `@react-three/drei`. Character and clips as GLB (glTF 2.0), Draco or Meshopt compressed. Lazy-load the 3D bundle only on screens that show 3D. |
| Content | Pose content is static JSON shipped with the build (`/content/poses.json`, `/content/flows.json`), validated against the schema in §14 at build time. |
| Fonts | Self-hosted via `@fontsource` packages (Fraunces, Nunito Sans). No runtime calls to Google Fonts. |
| Icons | `lucide-react`. |
| SRS algorithm | SM-2 variant with four grades (Again / Hard / Good / Easy), specified in §15. Scheduler sits behind a small interface so FSRS can replace it later. |
| Analytics | None in v1 (keeps it free and private). |
| Offline | Nice-to-have: a service worker (e.g. `vite-plugin-pwa`) caching the app shell, content JSON, and GLBs after first load. |

**Out of scope for v1:** accounts, sync across devices, social features, payments, video, audio narration, user-authored poses.

---

## 3. Sitemap & routes

```mermaid
graph TD
  H["/ Home"] --> S["/study Study session"]
  H --> L["/poses Pose library"]
  H --> P["/progress Progress"]
  H --> F["/flows Flows (nice-to-have)"]
  L --> D["/poses/:poseId Pose detail"]
  D --> S2["/study?pose=:poseId Study this pose"]
  D --> D2["/poses/:relatedId Related pose"]
  S --> SUM["Session summary (state of /study)"]
  F --> FP["/flows/:flowId Flow player"]
  H --> SET["/settings Settings & data"]
  P --> SET
  ANY["Any route"] --> NF["* Not found"]
```

| Route | Screen | Notes |
|---|---|---|
| `/` | Home / dashboard | Hero, today's due count, quick actions, featured poses. |
| `/poses` | Pose library | Grid of pose cards; search + filters via query params (`?level=&category=&q=`). |
| `/poses/:poseId` | Pose detail | 3D viewer + Wanda content slots + related poses. Unknown id → not-found state. |
| `/study` | Flash-card study session | Optional `?pose=:poseId` to study one pose; `?deck=new` to learn new poses only. |
| `/progress` | Progress | Streak, counts, heatmap, per-pose mastery. |
| `/flows` | Flow list (nice-to-have) | |
| `/flows/:flowId` | Flow player (nice-to-have) | |
| `/settings` | Settings & data | Motion preference, daily new-card limit, export/import, reset, disclaimer, credits. |
| `*` | Not found | Friendly message + link Home. |

**Navigation.**
- **Mobile (< 768px):** bottom tab bar, fixed, 4 tabs: **Home** (house), **Poses** (person-standing), **Study** (layers), **Progress** (chart-no-axes-column). Flows is reached from Home and Library. Settings via a gear icon in the Home header. The tab bar is **hidden during an active study session and flow playback** to avoid mis-taps; an "End session" / "Exit" control replaces it.
- **Desktop (≥ 1024px):** top header bar: logo/wordmark left; Home, Poses, Study, Progress, Flows center; settings gear right.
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
1. `/poses` → grid. Search by English or Sanskrit name; filter chips for level and category.
2. Each library card shows thumbnail (still image), English name, Sanskrit name, level badge, and a small mastery dot (new / learning / learned / mastered).
3. Tap → `/poses/:poseId`. Back returns to the library with filters and scroll position preserved (filters live in the URL).

### 4.4 Pose detail
1. Viewer loads (poster still shown meanwhile). Auto-plays the transition into the pose once, then holds (unless reduced motion).
2. User orbits, plays/pauses, scrubs steps, changes speed.
3. Scrolls content slots (Wanda), sees related poses.
4. Actions: **"Study this pose"** (→ `/study?pose=`), **"Add to review" / "Suspend"** toggle for this pose's card.

### 4.5 Flow (nice-to-have)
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
1. Header: wordmark "Yoga Pose Trainer" (working name, see open questions) left, settings gear right.
2. Greeting line: time-of-day neutral, e.g. "Welcome back" (returning) — no personal name (no accounts).
3. **Today card** (primary): "12 poses due today" + streak chip "🔥 4-day streak" (icon: Lucide `flame`) + primary button **"Review 12 poses"**. If nothing due: "You're all caught up for today." + secondary button "Learn new poses" (if new poses remain) or "Browse poses".
4. Quick stats row: 3 small tiles — **Learned**, **Mastered**, **Due**.
5. **Continue / featured poses**: horizontal scroll of 4–6 pose thumbnails (recently viewed, else a curated starter set flagged `featured: true` in content).
6. Flows teaser card (only if flows ship): "Try a 10-minute flow".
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

**Mobile (returning)**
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

**Desktop (returning)**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress   Flows        [⚙] │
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

**Blocks:** header with title "Poses"; search field (placeholder "Search poses"); horizontally scrollable filter chips: **All · Beginner · Intermediate** and category chips from content (`category` values); result count ("24 poses"); responsive grid of **PoseTile**s.

**PoseTile:** 4:5 thumbnail (still image, `loading="lazy"`), English name (semibold), Sanskrit name (smaller, muted, italic), level badge, mastery indicator (dot + text label for screen readers: "Mastered"). Entire tile is one link.

**Grid columns:** mobile 2; ≥ 640px 3; ≥ 1024px 4; ≥ 1280px 5.

**Mobile**
```
┌───────────────────────────────┐
│ Poses                         │
│ [🔍 Search poses            ] │
│ (All)(Beginner)(Intermediate)→│
│ (Standing)(Seated)(Balance) → │
│ 24 poses                      │
│ ┌────────────┐ ┌────────────┐ │
│ │  [thumb]   │ │  [thumb]   │ │
│ │            │ │            │ │
│ │ Pose name  │ │ Pose name  │ │
│ │ sanskrit   │ │ sanskrit   │ │
│ │ Beginner ● │ │ Interm.  ● │ │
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
│ Yoga Pose Trainer      Home   Poses   Study   Progress   Flows        [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ Poses                                          [🔍 Search poses        ] │
│ (All) (Beginner) (Intermediate)  (Standing) (Seated) (Balance) (Twist)   │
│ 24 poses                                                                 │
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
1. Top bar: back button (returns to library or previous), pose English name as page `<h1>`, overflow menu (⋯): "Suspend from reviews" / "Resume reviews".
2. **3D viewer** (component `PoseViewer`): aspect 1:1 on mobile (min height 320, max 60vh), 4:3 on desktop. Poster still image shown until the model is ready.
   - Overlay controls, bottom of viewer: **Play/Pause** (left), **step controls** ◀ step ▶ with step label ("Step 2 of 4 · [[WANDA: step label]]"), **speed** segmented control (0.25× / 0.5× / 1×), **Reset view** (rotate-ccw icon).
   - Timeline scrubber above the controls: draggable, with tick marks at each step keyframe.
   - Hint chip, first visit only: "Drag to rotate · Pinch to zoom".
   - Orbit: drag/one-finger rotate; pinch or wheel zoom (clamped); no pan. Polar angle clamped 30°–100° from vertical so the camera never goes under the floor. Auto-rotate: off by default; toggle in viewer menu.
3. Title block: English name (`h1` on desktop may move here; only one `h1` per page), Sanskrit name + transliteration, level badge, category chips, one-line summary `[[WANDA: summary]]`.
4. Mastery strip: state label + next due ("Learned · next review in 6 days") and button **"Study this pose"**.
5. Content sections, in order, each a collapsible `<section>` on mobile (Cues and Steps open by default), all open on desktop. Field names follow Wanda's content spec (`poses.md` §3); see §14 for the mapping:
   - **Caution badges** row directly under the title block: one badge per `caution_flags` entry, using Wanda's flag vocabulary and badge wording. Icon + short label; never color alone.
   - **Steps / keyframes**: `keyframes` (3–5 numbered frames: entry, held pose, exit) shown as an ordered list with durations; tapping a frame seeks the viewer.
   - **Cues**: `cues`
   - **Common mistakes**: `common_mistakes`
   - **Modifications**: `modifications`
   - **Cautions**: `contraindications` — visually distinct card with warning icon and the caution color tokens (§12). Always rendered if non-empty; never collapsed on desktop.
   - **Easier / harder**: `easier` and `harder` pose links (replace a generic "related poses" list).
6. **Related poses**: covered by the Easier / harder links above; render as horizontal PoseTiles.
7. Short safety note + link to full disclaimer.

**Step ↔ content link:** tapping a step in the Steps list seeks the viewer to that step's keyframe and pauses (nice-to-have).

**Mobile**
```
┌───────────────────────────────┐
│ [←]  Pose name            [⋯] │
│ ┌───────────────────────────┐ │
│ │                           │ │
│ │                           │ │
│ │       [ 3D FIGURE ]       │ │
│ │                           │ │
│ │  (drag to rotate)         │ │
│ │ ──●────|──────|─────────  │ │
│ │ [❚❚] [◀][▶] Step 2/4 0.5× │ │
│ │              [↺ reset]    │ │
│ └───────────────────────────┘ │
│ Pose name                     │
│ Sanskrit name · translit.     │
│ [Beginner] [Standing]         │
│ [[WANDA: summary]]            │
│ ┌───────────────────────────┐ │
│ │ Learned · next in 6 days  │ │
│ │ [   Study this pose    ]  │ │
│ └───────────────────────────┘ │
│ ▾ Steps                       │
│   1. [[WANDA: step]]          │
│   2. [[WANDA: step]]          │
│ ▾ Cues                        │
│   • [[WANDA: cue]]            │
│ ▸ Benefits                    │
│ ▸ Modifications               │
│ ┌───────────────────────────┐ │
│ │ ⚠ Cautions                │ │
│ │ [[WANDA: cautions]]       │ │
│ └───────────────────────────┘ │
│ Related poses                 │
│ ┌─────┐┌─────┐┌─────┐         │
│ │thumb││thumb││thumb│ →       │
│ └─────┘└─────┘└─────┘         │
│ ⓘ Read safety notes ›         │
├───────────────────────────────┤
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress   Flows        [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ [←] Back to poses                                                        │
│ ┌──────────────────────────────────────┐  Pose name                  [⋯] │
│ │                                      │  Sanskrit name · translit.      │
│ │                                      │  [Beginner] [Standing]          │
│ │                                      │  [[WANDA: summary]]             │
│ │           [ 3D FIGURE ]              │  ┌────────────────────────────┐ │
│ │                                      │  │ Learned · next in 6 days │ │
│ │                                      │  │ [ Study this pose ]      │ │
│ │                                      │  └────────────────────────────┘ │
│ │  ────●─────|────────|──────────────  │  Steps                          │
│ │  [❚❚] [◀] [▶]  Step 2 of 4           │   1. [[WANDA: step]]             │
│ │  Speed (0.25×)(0.5×)(●1×)   [↺ Reset]│   2. [[WANDA: step]]             │
│ └──────────────────────────────────────┘  Cues                           │
│                                            • [[WANDA: cue]]              │
│  Related poses                             Benefits                      │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐           [[WANDA: benefits]]           │
│  │thumb│ │thumb│ │thumb│ │thumb│           Modifications                  │
│  └─────┘ └─────┘ └─────┘ └─────┘           [[WANDA: modifications]]       │
│                                            ┌────────────────────────────┐ │
│  ⓘ Read safety notes ›                     │ ⚠ Cautions                 │ │
│                                            │ [[WANDA: cautions]]        │ │
│                                            └────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```
Desktop: viewer column ≈ 7/12, sticky (stays in view while content scrolls); content column ≈ 5/12.

**States:** viewer loading = poster still + small "Loading 3D…" label bottom-left. WebGL unavailable or model load failure = poster still stays, controls hidden except nothing, caption "3D view unavailable. Showing a still image." Reduced motion = still-frame mode (§10.4). Unknown pose id = "We couldn't find that pose." + "Back to poses". Content slot empty (Wanda hasn't filled it) = section hidden entirely (not an empty heading).

---

### 5.4 Flash-card Study Session (`/study`)

Wireframes: [front mobile](wireframe-flashcard-front-mobile.png) · [back mobile](wireframe-flashcard-back-mobile.png) · [front desktop](wireframe-flashcard-front-desktop.png) · [back desktop](wireframe-flashcard-back-desktop.png)

**Purpose:** fast recall practice. One card at a time, front → flip → rate.

**Session chrome (both sides):**
- Top bar: **✕ End session** (left), **session progress bar** (center, with text "5 / 18" to its right), optional deck label.
- Card area centered.
- Bottom: action area (front: "Show answer"; back: four grade buttons). On mobile this is pinned above the safe-area inset.

**Front**
- Visual: the pose shown as the **3D figure holding the pose** (static hold frame, slowly orbitable; auto-rotate off) — or, if reduced motion / WebGL unavailable / low-power fallback, the **still image**. On the front the viewer allows orbit but **tapping the figure flips the card**; a drag of > 8px is treated as orbit, not a tap.
- Prompt under the visual: **"What's this pose?"**
- Small helper: "Tap to reveal" (hidden after first session).
- Action: full-width button **"Show answer"** (Space).

**Back**
- Smaller visual (≈ 40% of front height on mobile) so text fits; on desktop the visual stays left and the answer sits right.
- **English name** (`h2`, display font), **Sanskrit name** + transliteration.
- **Key info slot:** `[[WANDA: flashcardKeyInfo]]` — up to 3 short bullets (≤ 80 chars each).
- Chips: level, category.
- Link: **"See full pose ›"** opens `/poses/:poseId` in the same tab; returning resumes the same card on its back.
- **Grade buttons**, 4 across (2 × 2 on very narrow < 340px):

| Button | Key | Color token | Sublabel |
|---|---|---|---|
| **Again** | 1 | `grade-again` (clay) | next interval, e.g. "<10 min" |
| **Hard** | 2 | `grade-hard` (ochre) | e.g. "1 d" |
| **Good** | 3 | `grade-good` (sage) | e.g. "3 d" |
| **Easy** | 4 | `grade-easy` (blue) | e.g. "5 d" |

Sublabels are computed by the scheduler preview (§15.4) and formatted as "<10 min", "1 d", "6 d", "2 wk", "3 mo".

**Flip animation:** 3D Y-axis card flip, 300 ms, ease-out. Reduced motion: crossfade 150 ms, no rotation.

**Mobile: front**
```
┌───────────────────────────────┐
│ [✕]  ▓▓▓▓▓▓▓░░░░░░░░  5 / 18  │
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
│ [✕]  ▓▓▓▓▓▓▓░░░░░░░░  5 / 18  │
│ ╭───────────────────────────╮ │
│ │   [ 3D FIGURE / STILL ]   │ │
│ ├───────────────────────────┤ │
│ │ Pose name                 │ │
│ │ Sanskrit name · translit. │ │
│ │ [Beginner] [Standing]     │ │
│ │ • [[WANDA: key info]]     │ │
│ │ • [[WANDA: key info]]     │ │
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
│ [✕ End session]        ▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░  5 / 18                    │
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
│ [✕ End session]        ▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░  5 / 18                    │
│                                                                          │
│        ╭──────────────────────────────────────────────────╮              │
│        │                        │ Pose name               │              │
│        │                        │ Sanskrit name · translit│              │
│        │  [ 3D FIGURE IN POSE ] │ [Beginner] [Standing]   │              │
│        │                        │ • [[WANDA: key info]]   │              │
│        │                        │ • [[WANDA: key info]]   │              │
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
│        Done                   │
└───────────────────────────────┘
```

**States:**
- Loading: skeleton card.
- **Nothing due:** "You're all caught up." Sub: "Next review: {relative time}." Buttons: "Learn new poses" (if any unlearned and daily limit not reached), "Browse poses". If the daily new limit is reached: "You've learned today's new poses. Nice work." + "Browse poses".
- **Single-pose mode** (`?pose=`): one card; after rating → "Back to pose".
- Storage write failure: non-blocking toast "Couldn't save that answer on this device." Session continues in memory.
- Undo: after rating, a small "Undo" toast for 5 s (key **Z**) restores the previous card state (nice-to-have).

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
│ Yoga Pose Trainer      Home   Poses   Study   Progress   Flows        [⚙] │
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

### 5.6 Flow Player (`/flows/:flowId`) — nice-to-have

**Flow list (`/flows`):** cards with flow name, duration, pose count, level. `[[WANDA: flow names, descriptions, sequencing]]`.

**Player blocks:**
- Top: ✕ Exit, flow name, "Pose 3 of 8".
- Viewer: 3D figure (plays transition clip into the pose, then holds with subtle breathing idle optional) or still.
- **Countdown ring** around a large time readout ("0:24"), or a linear timer bar under the viewer on small screens.
- Current pose name + `[[WANDA: short cue for flow]]` (optional one line).
- Next-up preview chip: thumbnail + name.
- Controls: ◀ Previous · ▶/❚❚ Pause · Next ▶. Speed not needed; optional "Hold longer +15 s".
- Phases: **Transition** (e.g. 5 s, label "Moving into…") → **Hold** (pose duration) → next. Optional **Get ready** 3-2-1 before the first pose.
- Audio: optional soft chime at transitions, off by default (respects silent use).

**Mobile**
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

**Desktop**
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
| `PoseTile` | library, home, related | grid, horizontal | loading skeleton, image error (placeholder figure icon), hover |
| `MasteryBadge` | tiles, detail, progress | new, learning, learned, mastered, suspended | — |
| `MasteryBar` | progress | — | 0–100 |
| `PoseViewer` | detail, study front/back, flow | interactive (detail), display (study), timed (flow) | loading, ready, playing, paused, still-fallback, error |
| `ViewerControls` | detail | — | play/pause, disabled at ends for step buttons |
| `TimelineScrubber` | detail | with step ticks | default, dragging, focus |
| `SpeedControl` | detail | segmented 0.25× / 0.5× / 1× | selected |
| `StepList` | detail | — | collapsed/expanded (mobile) |
| `ContentSection` | detail | steps, cues, benefits, modifications, cautions | collapsed/expanded; hidden if empty |
| `CautionCard` | detail | — | — |
| `FlashCard` | study | front, back | entering, flipping, flipped, exiting |
| `GradeButton` | study | again, hard, good, easy | default, hover, focus, pressed |
| `SessionProgress` | study | — | 0–100% |
| `SessionSummary` | study | completed, ended early | — |
| `StreakCard` | progress, home chip | — | 0 streak, active |
| `Heatmap` | progress | 12 / 26 weeks | loading, empty, hover tooltip |
| `MasteryList` / `MasteryRow` | progress | — | empty, filtered empty |
| `FlowTimer` | flow | ring, bar | running, paused, transition |
| `Dialog` | settings reset, end session, import | confirm, choice | open/closed; focus trapped |
| `Toast` | study undo, save errors | info, error | visible 5 s |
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

Shortcuts are ignored when focus is in a text input, and never override browser/OS shortcuts (ignore when Ctrl/Cmd/Alt is held).

| Context | Key | Action |
|---|---|---|
| Study, front | **Space** or **Enter** | Flip to back ("Show answer") |
| Study, back | **Space** | Replay / no-op (does not grade) |
| Study, back | **1** | Again |
| Study, back | **2** | Hard |
| Study, back | **3** | Good |
| Study, back | **4** | Easy |
| Study, back | **Z** | Undo last rating (if undo ships) |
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
- **Reduced-motion fallback for 3D:** replace animation with **still images of the pose**. On Pose detail, show the final pose still with step buttons ◀ ▶ that swap between **static key frames** (one per step, from `media.keyframes[].stillUrl`), with the step label announced. Orbit is disabled in still mode (or allowed only on user drag if a real-time 3D still render is used; default: disabled, still images only). No auto-play anywhere.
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
| detail.studyPose | Study this pose |
| detail.addToReview | Add to review |
| detail.suspend | Suspend from reviews |
| detail.resume | Resume reviews |
| detail.play / pause | Play / Pause |
| detail.resetView | Reset view |
| detail.speed | Speed |
| detail.rotateHint | Drag to rotate · Pinch to zoom |
| sections | Keyframes · Cues · Common mistakes · Modifications · Cautions · Easier · Harder |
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
- Flows teaser: **Try a 10-minute flow** · sub: Move through a gentle sequence at your own pace. `[[WANDA: confirm flow descriptions]]`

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

**Dark theme (nice-to-have, later):** bg `#1C2421`, surface `#242E2A`, ink `#DDE5DF` (12.35:1 on bg), muted `#A9B5AE` (7.48:1), primary `#7FBFA6` (ink `#1C2421` on it 7.48:1). Not required for v1.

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
**One neutral, approachable, stylized figure** used for every pose.

- **Proportions:** realistic-but-simplified adult human, neutral/androgynous body shape, about 7.5 heads tall. Not muscular, not thin-idealized; a friendly "average" build.
- **Face:** minimal. No realistic facial features: no eyes, nose detail, or mouth; at most a very subtle brow/nose plane so the head's facing direction is readable. Alternatively a smooth featureless head. Bald or simple sculpted hair cap, no hairstyle detail.
- **Skin/material:** soft matte (MeshStandardMaterial, roughness 0.75–0.9, metalness 0). Skin tone a warm neutral greige, `#D8CBBF`, so it reads as a mannequin rather than a specific person.
- **Outfit:** fitted, neutral, matte. Sleeveless top or fitted tee + fitted shorts/leggings ending above the knee, so shoulders, elbows, hips, knees, and ankles are visible for alignment. Outfit color `#5E7F73` (muted sage) with a thin `#C97B5A` accent trim optional. No logos, no patterns, no loose cloth (cloth hides joints and adds simulation cost).
- **Hands/feet:** simple, fingers can be simplified/merged if poly budget requires, but feet must show toe direction.
- **Silhouette readability:** joints should read clearly from any angle; avoid dark outfit on dark background.

### 13.4 Technical budget & rig
| Item | Requirement |
|---|---|
| Format | glTF 2.0 binary (.glb), Meshopt (`EXT_meshopt_compression`) or Draco geometry compression; textures ≤ 1024² (prefer none: flat material colors). |
| Poly budget | **≤ 25k triangles** for the character (target 12–20k). Whole scene ≤ 30k. |
| File size | Character GLB ≤ 1.5 MB compressed; each pose animation clip ≤ 300 KB (or all clips in one GLB ≤ 3 MB total). |
| Draw calls | ≤ 10 per frame. |
| Rig | **Humanoid skeleton compatible with Mixamo naming/retargeting**: Hips (root), Spine, Spine1, Spine2, Neck, Head, Left/Right Shoulder, Arm, ForeArm, Hand, UpLeg, Leg, Foot, ToeBase; fingers optional. Keep bone names stable (Mixamo prefix `mixamorig:` acceptable). ≤ 65 bones. Max 4 bone influences per vertex. |
| Root motion | In-place or authored root motion allowed, but the figure must stay centered in frame; camera target may follow hips if the pose travels. |
| Animation | Skeletal clips (no morph targets needed). 30 fps sampling is enough. |
| Performance target | 60 fps on a mid-range phone (e.g. 2021-era Android), ≥ 30 fps minimum. Pause rendering when tab hidden; use `frameloop="demand"` when paused and not orbiting. |

### 13.5 Animation clips & naming
Each pose has clips named with the pattern:

```
pose__<poseId>__enter     # transition from the start position into the pose
pose__<poseId>__hold      # optional subtle hold/breathing loop, 2–6 s, seamless
pose__<poseId>__exit      # optional transition out (used by flows)
transition__<fromPoseId>__<toPoseId>   # optional flow-specific transition; fallback = exit + enter
idle__standing            # neutral start position / idle
```

- `poseId` is the kebab-case id from content (e.g. `pose__warrior-ii__enter`).
- Step keyframes are **markers in time** on the `enter` clip, defined in content (`media.keyframes`), not separate clips. Step buttons seek to those times.
- Left/right variants of one-sided poses are separate pose ids (`…-left`, `…-right`) or use a `mirror` flag (mirroring a clip at runtime is acceptable if the rig is symmetric).

### 13.6 Free character sources & license notes
Verify licenses at download time and record the source + license in Settings → Credits.

| Option | Fit | License notes |
|---|---|---|
| **Mixamo "Y Bot" or "X Bot"** (Adobe) — **recommended starting point** | Ready-made, neutral, mannequin-like, featureless-ish faces; standard Mixamo humanoid rig, so Mixamo animations and the Mixamo auto-rigger conventions apply directly. Recolor materials to the palette above. | Free with an Adobe account. Mixamo's FAQ states characters and animations are free, with no licensing or royalty fees, for commercial or non-commercial projects. **Restriction:** don't redistribute the raw character/animation files as standalone assets (e.g. asset packs); embedding them in the app is fine. Not for training ML models. Requires sign-in to download. Source: Adobe Mixamo FAQ, https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400 |
| **Quaternius Universal Base Characters** | Stylized, game-ready humanoid base models with a humanoid rig designed for retargeting. Would need material/face simplification to match the mannequin look. | **CC0** (public domain), no attribution required. Source: https://quaternius.itch.io/universal-base-characters. Rig naming differs from Mixamo, so Mixamo clips need retargeting (e.g. in Blender). |
| **Custom simple stylized mannequin** modeled in Blender | Best control over the "clean, approachable" look. | Owned by Noah/project. Rig it with the Mixamo auto-rigger (same license terms as above) or Blender's Rigify and retarget. Most effort. |
| ~~Ready Player Me~~ | — | **Not recommended:** Ready Player Me was acquired by Netflix (Dec 2025) and its services were discontinued on Jan 31, 2026. |

**Recommendation:** start with **Mixamo Y Bot**, recolored (greige body, sage outfit), because it already looks like a neutral mannequin and is rig-compatible with Mixamo-style animation. Keep the character behind a single `character.glb` so it can be swapped later.

**Animation source:** yoga pose transitions are unlikely to exist as ready Mixamo clips; assume clips are **custom-authored or keyframed** (Blender) on the chosen rig, by whoever Jarvis assigns. Animation authorship is outside design scope.

### 13.7 Still images
Each pose needs stills for thumbnails, posters, and reduced-motion frames: `thumbnailUrl` (square, 512²), `posterUrl` (final pose, 1024²), and one still per keyframe. Generate them by rendering the same 3D scene offline (same camera, lighting) to WebP, so stills and 3D match exactly. Store under `/public/poses/<poseId>/`.

---

## 14. Pose content data schema

Content lives in `/content/poses.json` (array of `Pose`) and `/content/flows.json`. Fields marked **W** are filled by Wanda. Fields marked **A** are filled by the animation/3D owner. Fields marked **E** are engineering/design.

```ts
// content/types.ts

export type Level = "beginner" | "intermediate";

export type PoseCategory =
  | "standing" | "seated" | "balance" | "forward-fold" | "backbend"
  | "twist" | "inversion" | "restorative" | "core" | "kneeling" | "supine" | "prone";

export interface ContentBlock {
  /** Short plain text. Markdown not supported in v1. */
  text: string;
}

export interface Modification {
  title: string;          // W e.g. prop or variation name
  text: string;           // W
}

export interface Keyframe {
  /** Seconds from the start of the "enter" clip. */
  time: number;           // A
  /** Short label shown in the step indicator. */
  label: string;          // W
  /** Static image for this step (reduced-motion mode). */
  stillUrl: string;       // A
}

export interface CameraPreset {
  /** Degrees. 0 = facing the figure's front; 35 = default 3/4 front. */
  azimuthDeg: number;
  /** Degrees above horizontal. Default 12. */
  elevationDeg: number;
  /** Optional distance in meters; otherwise auto-fit. */
  distance?: number;
  /** Optional target offset [x, y, z] in meters. */
  target?: [number, number, number];
}

export interface PoseMedia {
  /** GLB containing this pose's clips (may be a shared file). */
  animationUrl: string;          // A
  clips: {
    enter: string;               // A e.g. "pose__warrior-ii__enter"
    hold?: string;               // A
    exit?: string;               // A
  };
  keyframes: Keyframe[];         // A (times) + W (labels)
  thumbnailUrl: string;          // A
  posterUrl: string;             // A
  camera?: CameraPreset;         // A
  /** Screen-reader description of the pose as shown. */
  altText?: string;              // W
  mirrorOf?: string;             // A optional poseId this is a mirror of
}

export interface Pose {
  id: string;                    // E kebab-case, stable, e.g. "warrior-ii"
  order: number;                 // E display/teaching order
  name: string;                  // W English name
  sanskritName: string;          // W transliteration with diacritics
  sanskritSimple?: string;       // W ASCII transliteration for search
  aliases?: string[];            // W alternate names for search
  level: Level;                  // W
  categories: PoseCategory[];    // W
  featured?: boolean;            // E/W show in Home starter set
  summary: string;               // W one line, ≤ 120 chars
  steps: string[];               // W ordered
  cues: string[];                // W
  benefits: string[];            // W
  modifications: Modification[]; // W
  cautions: string[];            // W
  /** Up to 3 short bullets (≤ 80 chars each) for the flash-card back. */
  flashcardKeyInfo: string[];    // W
  /** Optional one-line cue used by the flow player. */
  flowCue?: string;              // W
  relatedPoseIds: string[];      // W
  media: PoseMedia;              // A
  contentStatus: "placeholder" | "draft" | "reviewed"; // W
}

export interface FlowStep {
  poseId: string;                // W
  side?: "left" | "right";       // W
  transitionSec: number;         // W default 5
  holdSec: number;               // W
}

export interface Flow {
  id: string;                    // E
  name: string;                  // W
  description: string;           // W
  level: Level;                  // W
  steps: FlowStep[];             // W
  contentStatus: "placeholder" | "draft" | "reviewed"; // W
}
```

**Placeholder content for development:** engineering may generate placeholder poses where every W text field is the literal string `[[WANDA: <field>]]`, and `contentStatus: "placeholder"`. Pose names used as placeholders must be replaced or approved by Wanda. The UI hides any section whose field is empty or still a placeholder in production builds.

**Validation:** build-time check (e.g. `zod`) for required fields, id uniqueness, `relatedPoseIds` pointing to existing ids, `flashcardKeyInfo.length ≤ 3`, keyframe times ascending.

---

### 14.1 Alignment with Wanda's content spec (`poses.md`)

Wanda's `poses.md` (36 poses, marked complete v1) defines the content fields. Where the schema above differs, **Wanda's field names win**. Build `poses.json` from `poses.md` using this mapping:

| Wanda field (`poses.md`) | Design schema field above | UI placement |
|---|---|---|
| `id` | `id` | route `/poses/:poseId` |
| `english_name` | `name` | titles, card back, tiles |
| `sanskrit_name` | `sanskritName` | detail, card back, tiles |
| `sanskrit_ascii` | `sanskritSimple` | search |
| `category` (primary + optional secondary; adds `hip-opener`, `rest`; no `core`, `inversion`, `restorative`) | `categories` | chips, library filters |
| `difficulty` 1 / 2 / 3 | `level` | badge + filter: 1 "Foundational", 2 "Beginner", 3 "Gentle progression" (labels for Wanda to confirm) |
| `cues` | `cues` | detail |
| `common_mistakes` | — (add) | detail section "Common mistakes" |
| `modifications` | `modifications` | detail |
| `contraindications` | `cautions` | detail caution card |
| `caution_flags` | — (add) | badges on detail, library tile, flash-card back |
| `easier` / `harder` | `relatedPoseIds` | detail "Easier" / "Try next" rows |
| `keyframes` (3–5 numbered, each with a duration and description incl. breath labels) | `media.keyframes` + steps | step controls, still frames, detail list |

Not in Wanda's schema, so design treats them as optional: `summary` (fallback: first cue), `steps` (use `keyframes`), `benefits` (omit section unless Wanda adds it), `flashcardKeyInfo` (fallback: first 2 `cues`). Flows: Wanda defines a safe beginner-flow list, sequencing rules, and allowed transitions (`poses.md` §4–5); the flow player must follow those rules, and flow generation logic belongs to engineering + Wanda.

Animation notes from Wanda that affect the viewer: clips **loop** (final keyframe matches the first), include entry, hold, and exit; flash-card previews are shortened; mirrored versions exist for the left side of one-sided poses; every movement and hold carries continuous-breathing labels, so the step label area must fit a breath label such as "(inhale)".

## 15. SRS & progress data model

### 15.1 Storage
- **IndexedDB** database `yoga-pose-trainer`, version 1:
  - store `cards`, key `poseId`
  - store `reviewLog`, key auto-increment `id`, index `reviewedAt`, index `poseId`
  - store `dailyStats`, key `date` (`YYYY-MM-DD`, local time)
  - store `meta`, key `key` (schema version, onboardedAt, streak cache)
- **localStorage** key `ypt.settings` for settings (small, synchronous).
- If IndexedDB is unavailable, fall back to localStorage for all stores; if both fail, run in memory and show the storage banner.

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

### 15.3 Scheduler (SM-2 variant, Anki-like)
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
- A day counts as practiced if `dailyStats.reviews ≥ 1` (any rating) or a flow was completed (if flows ship; open question).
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
- [ ] Progress persists across reloads and browser restarts on the same browser.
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
- [ ] Search matches English, Sanskrit (with or without diacritics), and aliases.
- [ ] Filters are reflected in the URL and restored on back navigation.
- [ ] Grid shows 2/3/4/5 columns at the specified breakpoints.
- [ ] No-results state shows the query and a "Clear filters" action.

### Pose detail
- [ ] Viewer shows poster still while loading, then the 3D figure.
- [ ] Plays the enter transition once, then holds; play/pause works.
- [ ] Orbit by drag/touch, zoom by pinch/wheel within clamps; reset view restores the pose's default camera.
- [ ] Step ◀ ▶ jump to keyframes; label shows "Step n of m".
- [ ] Speed 0.25× / 0.5× / 1× applies to playback.
- [ ] Content sections render Wanda's fields in order: caution badges, Keyframes/Steps, Cues, Common mistakes, Modifications, Contraindications (caution card), Easier, Harder; empty sections are hidden.
- [ ] Cautions render in the caution card style.
- [ ] "Study this pose" opens `/study?pose=:id`.
- [ ] Reduced motion: still frames with step navigation, no auto-play.
- [ ] WebGL failure: still image + "3D view unavailable" caption; rest of page works.
- [ ] Viewer has the screen-reader label from §10.5.

### Study session
- [ ] Front shows the pose visual and "What's this pose?"; no names visible.
- [ ] Tap card, "Show answer", Space, or Enter flips to the back.
- [ ] Back shows English name, Sanskrit name, up to 3 key-info bullets, chips, "See full pose".
- [ ] Four grade buttons show the next interval preview; keys 1–4 grade.
- [ ] Ratings update the card per §15.3 and append a review log entry.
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

### Flow player (if shipped)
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

**For Noah**
1. Product name: "Yoga Pose Trainer" is a working title. Keep it, or do you have a name/brand?
2. Any brand colors or existing visual identity to align with (e.g. Ark Builder Labs)?
3. Hosting preference among free static hosts (Cloudflare Pages, GitHub Pages, Vercel)?
4. Should flows be in v1 or deferred to v1.1?
5. Is a dark theme wanted for v1, or later?
6. Target launch scope: how many poses at launch?

**For Jarvis**
1. Confirm IndexedDB via `idb`/Dexie vs. localStorage-only for simplicity.
2. Who authors the pose animation clips, and in what tool? Are transitions custom-keyed?
3. OK to use Mixamo Y Bot (requires Adobe sign-in to download; no redistribution of raw files)?
4. Offline support (service worker) in v1 or later?
5. Should the scheduler be SM-2 as specified, or FSRS from the start (e.g. `ts-fsrs`)?
6. Undo last rating: include in v1?
7. Performance budget: confirm lazy-loading strategy and GLB compression choice (Meshopt vs Draco).

**For Wanda**
1. `poses.md` §1 disclaimer is now the source of truth; confirm the short-note wording ("Practice within your limits. Read safety notes ›") and the "I understand" acknowledgement.
2. Confirm the field mapping in §14.1, and whether to add `summary`, `benefits`, or `flashcardKeyInfo`, or use the fallbacks.
3. Difficulty labels for 1 / 2 / 3 ("Foundational", "Beginner", "Gentle progression"): OK?
4. Which poses are in the starter set / "featured"?
5. Should flows count toward streaks?
6. Alt text for each pose's 3D view.
7. Any props (blocks, straps) that must be shown in 3D?

---

## 18. Asset index

Design images are in this folder (`docs/design/`). Wanda's content is in [`content/poses.md`](../../content/poses.md).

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
