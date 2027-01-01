# Yoga Pose Trainer: UX & Visual Design Spec (v1, pre-factory)

**Changelog:** 2027-01-01 — a fresh Claude subagent does the safety sign-off of every pose (§13.5). 2026-12-31 — Claude takes over Wanda's safety sign-off, by Noah's decision (§13.5).

v1.2, 2026-12-30 — switched the 3D viewer to the TalktoFit-style male and female anatomical mannequins, added muscle highlights, wrong-form views, props, and `/licenses`; applied Wanda's updated safety, content fields, difficulty labels, starter set, and streak rules.

v1.1, 2026-12-30 — applied Jarvis's engineering decisions, added the no-clip state and single-level undo, applied Noah's product decisions, and aligned pose detail with Wanda's `poses.md` fields.

| | |
|---|---|
| **Owner (design)** | Emma · Creative Director |
| **Engineering lead** | Jarvis · Lead Engineer (hands off to the software factory) |
| **Pose content & safety** | Wanda · Health & Fitness, an AI role. Claude signs off clips and pictures (§13.5) |
| **Status** | v1.2 for review, Dec 30, 2026 |
| **Stack (v1)** | React + Vite + TypeScript, three.js with TalktoFit's vendored player, static hosting on Vercel Hobby. Working name: "Yoga Pose Trainer". **No accounts.** All progress lives in the browser. |

> **Content boundary.** Pose cues, common mistakes, modifications, contraindications, caution flags, and any health claims belong to Wanda. This spec only defines **where** that content goes (slots marked `[[WANDA: …]]`) and its **shape** (schema in §14). Example pose names in wireframes (e.g. "Warrior II") are labels for layout only, not content.

---

## Contents
1. Goals, audience, principles
2. Scope & technical constraints (v1)
3. Sitemap & routes
4. User flows
5. Screen specs (Home, Library, Pose detail, Study session, Progress, Flow player, Settings/Data, no-clip state, Licenses)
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
| 3D | `three` with TalktoFit's vendored `ExercisePlayer`, wrapped in React as `PoseViewer`. Characters are the **TalktoFit male and female anatomical mannequins**; clips are per-pose, per-body **TTF1** files (§13). Lazy-load the 3D bundle only on screens that show 3D. |
| Content | Pose content is static JSON shipped with the build (`/content/poses.json`; `/content/flows.json` in product v1.1), validated against the schema in §14 at build time. |
| Fonts | Self-hosted via `@fontsource` packages (Fraunces, Nunito Sans). No runtime calls to Google Fonts. |
| Icons | `lucide-react`. |
| Animation production | **Decided:** generate clips from Wanda's keyframes and hold times on TalktoFit's male and female bodies, using TalktoFit's Python motion solver. No video or motion capture. Every clip and mistake variant needs its own approval by Claude for both bodies (§13.5). |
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
  SET --> LIC["/licenses Licenses"]
  SET --> SAFE["/safety Safety notes"]
  D --> SAFE
  P --> SET
  ANY["Any route"] --> NF["* Not found"]
```

| Route | Screen | Notes |
|---|---|---|
| `/` | Home / dashboard | Hero, today's due count, quick actions, featured poses. |
| `/poses` | Pose library | Grid of pose cards; search + filters via query params (`?difficulty=&category=&q=`). |
| `/poses/:poseId` | Pose detail | 3D viewer + Wanda content slots + easier/harder variations. Unknown id → not-found state. |
| `/study` | Flash-card study session | Default first study deck: starter set (§4.1). `?deck=starter` studies the starter set; `?deck=all` introduces other poses after the starter set; optional `?pose=:poseId` to study one pose; `?deck=new` to learn new poses only. |
| `/progress` | Progress | Streak, counts, heatmap, per-pose mastery. |
| `/flows` | Flow list (product v1.1) | |
| `/flows/:flowId` | Flow player (product v1.1) | |
| `/licenses` | Licenses | Linked from Settings. Full TalktoFit MIT notice and other open-source notices. |
| `/safety` | Safety notes | Full safety disclaimer from `poses.md` §1. Every short safety note links here. |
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
2. **Safety acknowledgement:** before the first practice, show one modal dialog (full-screen sheet on mobile). It is required for starting a study session, starting a flow (product v1.1), opening any pose detail, or logging practice, and for **deep links straight to a pose, study session, or flow**. Home, Library, Progress, Settings, `/safety`, and `/licenses` can be viewed without acknowledging.
   - While the stored acknowledgement is being read, don't render the gated screen. Until acknowledged, keep the gated screen and its 3D viewer unmounted, and don't start any animation or flow timer.
   - The dialog shows the **full disclaimer from `poses.md` §1, word for word** (§11.5). Directly above the button: **"Acknowledging this note does not mean you have medical clearance to practice."** The button reads **"I understand — continue"**.
   - On acknowledging, store `disclaimerVersion` = the current `DISCLAIMER_VERSION` and `disclaimerAcceptedAt` on this device. Start at `DISCLAIMER_VERSION = 1` and increment it whenever the full disclaimer changes. If the stored version is missing or differs from the current version, show the acknowledgement again before practice.
   - After acknowledging, continue to the originally requested screen. The modal traps focus; Esc does not acknowledge or dismiss it. A secondary **"Not now"** link returns to Home without saving an acknowledgement. If storage is unavailable, retain the acknowledgement in memory for the current visit only.
   - Show it once per disclaimer version. The full disclaimer remains reachable through the short safety note on every screen.
   - Home shows the welcome card: headline, one-sentence explanation, primary button **"Start with 5 poses"**, secondary link **"Browse poses"**, and the short safety note.
3. Tapping "Start with 5 poses" opens the safety acknowledgement if needed. After acknowledging, the app creates the progress record (with `onboardedAt`), marks the welcome card dismissed, and opens `/study?deck=starter` with up to 5 new poses from the starter set, in learning order.
4. First card of the first-ever session shows a one-time coach-mark strip: *"Try to name the pose, then tap the card to reveal. Space flips, 1–4 rate."* Dismissed by the first flip; never shown again.
5. After the session, the summary screen offers **"See your progress"** and **"Back home"**.

**Starter set and default first study deck.** Use Wanda's ten poses (`poses.md` §4) in this learning order:
1. `mountain-pose`
2. `tabletop`
3. `cat-cow`
4. `tree-pose`
5. `warrior-ii`
6. `easy-pose`
7. `bound-angle`
8. `knees-to-chest`
9. `supine-twist`
10. `savasana`

The default first study deck contains only these ten poses, in this order. With the default of 5 new poses per day, the first session introduces the first five and the next day introduces the remaining five. Later automatic new-card introductions follow the order in `poses.md`, after all published starter poses have been introduced. Skip any starter pose that is unpublished or suspended. Single-pose study remains available from any pose. The starter set is a suggestion; the user may skip any pose.

Returning visitor: Home shows the dashboard state (§5.1).

### 4.2 Daily review session
1. Entry: Home "Review N due" button, Study tab, or `/study`.
2. Session queue = due review cards + due learning cards + new poses (starter set first, in learning order) up to the remaining daily new limit, ordered: learning due → reviews due → new. Cap a session at 40 cards; remaining cards stay due.
3. For each card: **front** (figure in pose + prompt) → user recalls → **flip** (tap card, "Show answer", or Space) → **back** (names + key info) → **rate** Again / Hard / Good / Easy (buttons or keys 1–4). Each button shows the next interval it would schedule.
4. Again re-queues the card later in the same session (after the learning step, §15).
5. Session progress bar advances per card completed (a card rated Again is not "completed" until later rated Hard/Good/Easy).
6. Queue empty → **summary**: cards reviewed, accuracy-ish breakdown by grade, streak status, next due count/time. Buttons: "Study more" (only if more cards exist), "See progress", "Done".
7. "End session" (X) at any time → confirm only if ≥ 1 card was shown; answered cards are already saved. The confirmation also offers **"Stop for safety"**. Stopping for pain, dizziness, or any other safety reason keeps the day's streak credit and never subtracts progress (§15.6).
8. **Deck switching:** the study screen header or summary can offer **"Starter deck"** and **"All poses"**; `/study?deck=all` lets an experienced user introduce other poses. Default `/study` introduces new cards from the starter set until that set is exhausted.

### 4.3 Browsing the pose library
1. `/poses` → grid. Search by English or Sanskrit name; filter chips for difficulty (1–3) and category.
2. Each library card shows thumbnail (still image), English name, Sanskrit name, difficulty badge, and a small mastery dot (new / learning / learned / mastered).
3. Tap → `/poses/:poseId`. Back returns to the library with filters and scroll position preserved (filters live in the URL).

### 4.4 Pose detail
1. If the pose has a safety-approved clip, the viewer loads (poster still shown meanwhile), then plays the **enter** clip once and continues into the looping **hold** clip with subtle continuous breathing (unless reduced motion; §13.5). If there is no safety-approved clip, the viewer shows the no-clip state (§5.8).
2. User drags to orbit, switches male/female body, plays/pauses, scrubs frames, changes speed, explores muscle tags, wrong-form variants, and approved modifications.
3. Scrolls Wanda's content sections, then easier/harder variations.
4. Actions: **"Study this pose"** (→ `/study?pose=`), **"Add to review" / "Suspend"** toggle for this pose's card.

### 4.5 Flow (product v1.1)
1. `/flows` → choose a flow → `/flows/:flowId` shows overview (pose list, total time) → **Start** (requires the current safety acknowledgement, §4.1). Starting the flow records practice for that day immediately.
2. Player shows current pose in 3D (or still), countdown ring, next pose preview. Auto-advances through transition → hold.
3. Pause / previous / next / exit. Exit offers **"Stop for safety"** as well as a normal exit; both preserve the day's streak credit. Stopping for safety shows "Practice saved. Take your time and rest." End screen: "Flow complete", total time, "Practice again", "Back to flows". Flows do **not** change SRS scheduling in v1.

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
5. **Continue / featured poses**: on first run, **Start here** lists all ten starter poses as a numbered, horizontally scrollable row in learning order, each linking to its pose detail. For returning visitors, show recently viewed poses; if none, show the starter set in the same order.
6. Flows teaser card (**product v1.1 only**; hidden in v1): "Try a 10-minute flow".
7. Short safety note (§11.5), word for word, linking to the full disclaimer.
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
├───────────────────────────────┤
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
│ [Home] [Poses] [Study] [Prog] │
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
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
├───────────────────────────────┤
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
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
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = skeleton blocks for Today card and tiles (no spinner). Storage unavailable (e.g. private mode blocking IndexedDB) = inline notice "Your progress can't be saved in this browser mode. You can still study." and the app works in memory. Content load failure = error state (§6).

---

### 5.2 Pose Library (`/poses`)

**Blocks:** header with title "Poses"; search field (placeholder "Search poses"); horizontally scrollable filter chips: **All · 1 · Foundational · 2 · Beginner · 3 · Optional progression — learn the easier pose first** and category chips from content (`category` values); result count ("{n} poses", the number of published poses); responsive grid of **PoseTile**s.

Show below the difficulty filters on both mobile and desktop: **All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance.**

**PoseTile:** 4:5 thumbnail (still image, correct form only, `loading="lazy"`), `english_name` (semibold), `sanskrit_name` (smaller, muted, italic), difficulty badge, mastery indicator (dot + text label for screen readers: "Mastered"). Entire tile is one link.

**Safety:** show the short safety note (§11.5) below the grid.

**Grid columns:** mobile 2; ≥ 640px 3; ≥ 1024px 4; ≥ 1280px 5.

**Mobile**
```
┌───────────────────────────────┐
│ Poses                         │
│ [🔍 Search poses            ] │
│ (All)(1 Foundational)(2 Beg.)→│
│ (Standing)(Seated)(Balance) → │
│ All levels are optional. Use  │
│ modifications or skip any     │
│ pose. Difficulty does not     │
│ indicate medical clearance.   │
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
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress                [⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ Poses                                          [🔍 Search poses        ] │
│ (All)(1 Foundational)(2 Beginner)(3 Optional progression) (categories)  │
│ {n} poses                                                                │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐              │
│ │ [thumb] │ │ [thumb] │ │ [thumb] │ │ [thumb] │ │ [thumb] │              │
│ │ name    │ │ name    │ │ name    │ │ name    │ │ name    │              │
│ │ sanskrit│ │ sanskrit│ │ sanskrit│ │ sanskrit│ │ sanskrit│              │
│ └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘              │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐ …                                    │
│ All levels are optional. Use modifications or skip any pose. Difficulty  │
│ does not indicate medical clearance.                                     │
│ Educational use only, not medical advice. Never force a pose. Stop if    │
│ you feel pain or dizziness. Read safety notes ›                          │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = 6 skeleton tiles. Empty search = "No poses match '{query}'." + "Clear filters". Error = §6.

---

### 5.3 Pose Detail (`/poses/:poseId`)

Wireframes: [mobile](wireframe-pose-detail-mobile.png) · [desktop](wireframe-pose-detail-desktop.png)

**Purpose:** learn one pose in depth: see it from any angle, watch the transition in, read Wanda's guidance.

**Blocks:**
1. Top bar: back button (returns to library or previous), `english_name` as the visible page title, overflow menu (⋯): "Suspend from reviews" / "Resume reviews". Only one `<h1>` per page: the title in the title block is the `<h1>`.
2. **3D viewer panel** (component `PoseViewer`), styled like TalktoFit inside the panel (§13), while the surrounding page keeps our palette, type, and chrome. The panel is **plain white `#FFFFFF` in both light and dark themes**; its controls use the light-theme tokens and set `color-scheme: light` so native controls don't turn dark.
   - **Canvas:** aspect 4:5 on mobile (min height 320, max 60vh), 4:3 on desktop. Poster still shown until the model is ready. Drag (one finger on touch) to orbit; pinch or wheel to zoom; no pan. On touch screens set `touch-action: none` on the canvas so one-finger drags orbit; users scroll the page by swiping outside the canvas. Polar angle clamped 30°–100° from vertical. Auto-rotate off.
   - **Top row of panel:** **Male / Female** segmented toggle at the top right. Default **Male** until the user chooses; remember the choice in settings. Switching keeps the selected pose and restarts at the entrance of the corresponding approved clip. Approval is per body: if the selected body has no approved clip, show the no-clip state for that body but keep the Male/Female toggle available so the user can switch.
   - **Playback bar directly below the canvas:** one row for the **scrubber** (full width, ticks at keyframes), then one row with **Play/Pause**, **frame counter** ("Frame 42 / 240", 1-based, 30 fps, combined timeline of entrance + one hold cycle), and **speed 1× / 0.5×** (default 1×). A small **Reset view** button may sit in the canvas corner. Scrubbing pauses playback; releasing resumes only if it was playing before.
   - **Muscle tags:** two groups, **Working muscles** (`muscles_working`) and **Stretched muscles** (`muscles_stretched`), as a segmented tab control with wrapping chips below it. See §13.1 for glow behavior.
   - **Correct form / Wrong form** segmented toggle. Default **Correct form** on every visit. **Wrong form** reveals one pill per approved item in `wrong_form_variants`; selecting a pill shows that single mistake with the persistent warning **"Don't do this — wrong form"** and its `correction` inside the canvas, plus a **Back to correct form** button. Detail in §13.5.
   - **Props:** if the current view uses props, show a small caption under the canvas: "Props: Block, Strap". See §13.1.
   - **Phone layout:** everything stacks in one column in this order: body toggle → canvas → playback bar (scrubber on its own row) → muscle tabs and chips → form toggle and mistake pills → safety note. Chips wrap; nothing requires horizontal scrolling. All viewer controls are at least 44 × 44px.
   - **Safety note directly below the viewer panel:** the short safety note (§11.5), with **Read safety notes ›** linking to the full disclaimer. Show it in every viewer state.
   - **Caution badge strip:** compact badges for `caution_flags`, using Wanda's flag vocabulary (`poses.md` §2). Show it in every viewer state, including no-clip and reduced motion. Hide it when the pose has no flags.
3. Title block: `english_name` (`h1`), `sanskrit_name` (`sanskrit_ascii` is used for search only), **category** chips (primary first, then optional secondary), **difficulty** badge, and **summary** (`summary`).
   - Difficulty labels: **1 · Foundational**, **2 · Beginner**, **3 · Optional progression — learn the easier pose first**. Wanda's definitions: 1 = foundational; 2 = beginner with more balance, strength, or mobility; 3 = optional harder variation that remains gentle and safe. Use the same labels in the library and on flash cards; long labels wrap rather than truncate.
   - Directly under the difficulty badge, show: **"All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance."**
4. Mastery strip: state label + next due ("Learned · next review in 6 days"), button **"Study this pose"**, and secondary button **"Log practice"**. **Log practice** records that the user physically practiced this pose, including a modified or resting version; it asks for no duration and doesn't change SRS scheduling. After logging, show "Practice saved." If the user needs to stop because of pain, the same button still counts the practice.
5. Content sections, each a collapsible `<section>` on mobile (Cues open by default), all open on desktop:
   1. **Cues** — `cues` (3–5 items)
   2. **Common mistakes** — `common_mistakes` (2–4 items), grouped by how they are demonstrated:
      - **Shown in 3D:** `wrong_form_variants`; each item shows `source_mistake` and `correction`, with a **Show wrong form** button that selects that variant in the viewer (only if approved for the current body).
      - **Text-only mistakes:** `text_only_mistakes` as a plain text list. These have no 3D view, no pill, and no viewer button.
      - If any `common_mistakes` item appears in neither list, render it as text only.
   3. **Modifications** — `modifications` (1–2 items). Every modification remains fully written. If it has a safety-approved modified clip, add **View with block**, **View with strap**, etc., or **View modification**; selecting it loads that clip and shows a **Back to default pose** control. Otherwise show the written text only.
   4. **Contraindications** — `contraindications` — visually distinct card with warning icon and the caution color tokens (§12). Always expanded; never collapsible.
   5. **Easier variations** — `easier` (1–3 pose ids), horizontal row of PoseTiles.
   6. **Harder variations** — `harder` (1–3 pose ids), separate horizontal row, caption "Optional progression". These are suggestions, not automatic flow transitions.
   7. **Keyframes** — `keyframes` (3–5 numbered frames), ordered list with durations and Wanda's text including breath labels. Tapping a frame seeks the viewer to that keyframe and pauses when an approved clip exists; in reduced motion it shows that frame's still; in the no-clip state the list is plain text.
   8. **Caution flags** — `caution_flags` — full list of Wanda's caution wording. Skip this section and the strip when flags are none.
   9. **Benefits** — `benefits` (2–3 items), presented as movement or learning benefits.
   - `muscles_working` and `muscles_stretched` are displayed in the viewer panel rather than repeated in the content list.
6. The same short safety note (§11.5) + link to full disclaimer at the bottom of the page.

**Mobile**
```
┌─────────────────────────────────────────┐
│ [←] Pose name                     [⋯]   │
│ ┌─────────────────────────────────────┐ │
│ │ WHITE VIEWER          [●Male|Female]│ │
│ │                                     │ │
│ │      [ LIGHT-GRAY MANNEQUIN ]       │ │
│ │      working muscles: solid red     │ │
│ │            (contact shadow)         │ │
│ │ Drag to rotate                      │ │
│ │ ─────●────────|──────────           │ │
│ │ [▶ Play]   Frame 42 / 240  [●1×|.5×]│ │
│ │                                     │ │
│ │ Working muscles / Stretched muscles │ │
│ │ (● Working)   (◌ Stretched)         │ │
│ │ [[WANDA: muscles_working]]          │ │
│ │ [● Correct form | Wrong form]       │ │
│ └─────────────────────────────────────┘ │
│ Educational use only, not medical       │
│ advice. Never force a pose. Stop if     │
│ you feel pain or dizziness.             │
│ Read safety notes ›                     │
│ △ [[WANDA: caution_flags]]              │
│                                         │
│ english_name                            │
│ sanskrit_name                           │
│ [category] [difficulty: 1 · Found.]     │
│ All levels are optional. Use            │
│ modifications or skip any pose.         │
│ Difficulty does not indicate medical    │
│ clearance.                              │
│ [[WANDA: summary]]                      │
│ [Learned · next in 6 days            ]  │
│ [          Study this pose           ]  │
│                                         │
│ ▾ Cues                                  │
│   • [[WANDA: cues]]                     │
│ ▾ Common mistakes                       │
│   Wrong-form views:                     │
│   • [[WANDA: wrong_form_variants]]      │
│   Text-only mistakes:                   │
│   • [[WANDA: text_only_mistakes]]       │
│ ▾ Modifications                         │
│   [[WANDA: modifications]]              │
│   [ View with block ]                   │
│ ┌─────────────────────────────────────┐ │
│ │ △ Contraindications                 │ │
│ │ [[WANDA: contraindications]]        │ │
│ └─────────────────────────────────────┘ │
│ Easier variations → [[WANDA: easier]]   │
│ Harder variations → [[WANDA: harder]]   │
│ ▸ Keyframes   [[WANDA: keyframes]]      │
│ ▸ Caution flags [[WANDA: caution_flags]]│
│ ▸ Benefits   [[WANDA: benefits]]        │
│                                         │
│ Educational use only, not medical       │
│ advice. Never force a pose. Stop if     │
│ you feel pain or dizziness.             │
│ Read safety notes ›                     │
├─────────────────────────────────────────┤
│ [Home]   [Poses]   [Study]   [Progress] │
└─────────────────────────────────────────┘
```

**Desktop**
```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Yoga Pose Trainer      Home   Poses   Study   Progress          [⚙]                                  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [←] Back to poses                             english_name                         [⋯]               │
│ ┌──────────────────────────────────────────┐  sanskrit_name                                          │
│ │ WHITE VIEWER               [●Male|Female]│  [category] [1 · Foundational]                          │
│ │                                          │  All levels are optional. Use modifications             │
│ │         [ LIGHT-GRAY MANNEQUIN ]         │  or skip any pose. Difficulty does not                  │
│ │         working muscles: solid red       │  indicate medical clearance.                            │
│ │              (contact shadow)            │  [[WANDA: summary]]                                     │
│ │ Drag to rotate                 [Reset]   │  [Learned · next in 6 days] [Study this pose]           │
│ │ ──────●──────────|────────────           │  Cues              • [[WANDA: cues]]                    │
│ │ [▶ Play]  Frame 42 / 240     [●1× | .5×] │  Common mistakes                                        │
│ │ (● Working muscles) (◌ Stretched muscles)│   Wrong-form views • [[WANDA: wrong_form_variants]]     │
│ │ [muscle] [muscle] [muscle]               │   Text-only        • [[WANDA: text_only_mistakes]]      │
│ │ [● Correct form | Wrong form]            │  Modifications     • [[WANDA: modifications]]           │
│ └──────────────────────────────────────────┘                    [View with block]                    │
│ Educational use only, not medical advice.     ┌──────────────────────────────────────────┐           │
│ Never force a pose. Stop if you feel pain     │ △ Contraindications                      │           │
│ or dizziness. Read safety notes ›             │ [[WANDA: contraindications]]             │           │
│ △ [[WANDA: caution_flags]]                    └──────────────────────────────────────────┘           │
│                                               Easier variations → [[WANDA: easier]]                  │
│                                               Harder variations → [[WANDA: harder]]                  │
│                                               Keyframes         1. [[WANDA: keyframes]]              │
│                                               Caution flags     [[WANDA: caution_flags]]             │
│                                               Benefits          • [[WANDA: benefits]]                │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
Desktop: viewer column ≈ 7/12, sticky (stays in view while content scrolls; if the viewer panel is taller than the viewport, let it scroll internally or stick to its top); content column ≈ 5/12.

**Wrong form state (mobile and desktop viewer)**
```
┌─────────────────────────────────────────┐
│ WHITE VIEWER           [Male | ●Female] │
│ △ Don't do this — wrong form            │
│ [[WANDA: correction]]                   │
│ [LIGHT-GRAY MANNEQUIN: stressed area]   │
│ [▶ Play] Frame 12 / 90       [●1× |.5×] │
│ Correct form | [● Wrong form]           │
│ [● Mistake 1] [Mistake 2] [Mistake 3]   │
│                                         │
│ Text-only mistakes (no 3D view):        │
│ • [[WANDA: text_only_mistakes]]         │
│                                         │
│ Educational use only, not medical       │
│ advice. Never force a pose. Stop if     │
│ you feel pain or dizziness.             │
│ Read safety notes ›                     │
└─────────────────────────────────────────┘
```

**States:** viewer loading = poster still + small "Loading 3D…" label bottom-left. **No safety-approved clip** = §5.8. WebGL unavailable or model load failure = poster still stays, all playback controls hidden, caption "3D view unavailable. Showing a still image." Reduced motion = still-frame mode (§10.4). Unknown pose id = "We couldn't find that pose." + "Back to poses". Content slot empty = section hidden entirely (not an empty heading). No wrong-form variants approved for the current body = hide the Wrong form option and keep all mistakes readable as text.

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
- Visual: the pose shown as the **light-gray 3D figure holding the pose on white**, with working muscles highlighted as in §13 (plays the subtle **hold** breathing loop; Cat–Cow plays its alternating loop; auto-rotate off; starts directly in the held pose without replaying the entrance) — or, if reduced motion / WebGL unavailable / low-power fallback, the **still image**. On the front the viewer allows orbit but **tapping the figure flips the card**; a drag of > 8px is treated as orbit, not a tap.
- **Correct form only** on both sides: no Correct/Wrong form toggle, mistake pills, or wrong-form images.
- The selected Male/Female body follows Settings. A compact Male/Female toggle on the card changes that same preference without flipping the card. Flash cards don't need the full playback bar or muscle chips; the default working-muscle highlight, its text legend, and the live breath label (Inhale or Exhale) remain.
- Prompt under the visual: **"What's this pose?"** Don't show `flashcard_key_info.front` on the front, because it contains the pose's names.
- Small helper: "Tap to reveal" (hidden after first session).
- Action: full-width button **"Show answer"** (Space).
- **Safety note** (§11.5), word for word, outside the card's flip button, linking to the full disclaimer.

**Back**
- Smaller visual (≈ 40% of front height on mobile) so text fits; on desktop the visual stays left and the answer sits right.
- **Answer heading** (`h2`, display font): `flashcard_key_info.front`, verbatim (English name — Sanskrit name (plain-ASCII transliteration)). This is the stored front-side text revealed as the answer.
- **Key info:** every line of `flashcard_key_info.back`, preserving Wanda's wording: 1–2 **Cue:** lines followed by the **Caution:** line. The Caution line uses the caution card style with an icon and its text label; never omit it.
- Chips: `category`, `difficulty`. Show the difficulty explanation: **"All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance."**
- Caution badges: `caution_flags` (hide if none).
- **Safety note** (§11.5), word for word, linking to the full disclaimer.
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
- **What is restored:** the previous card, already flipped to its **back**, ready to rate again; the card's full SRS state before the rating (if it was new, it returns to new); the session queue (remove any re-queued copy created by Again and restore the interrupted next card behind it); session progress and grade counts; `dailyStats` (reviews and new-pose count) and the practice entry for that rating; recompute the streak from remaining practice (§15.6).
- **Persistence:** keep one in-memory snapshot. Write the restoration to storage atomically: restore the card, restore `dailyStats`, delete the undone `reviewLog` entry, and delete its linked `practiceLog` entry. If storage fails, restore in memory and show the save-error toast.
- **Cleared when:** the user ends or leaves the session, reloads the page, imports progress, or resets progress. Opening "See full pose" and returning to the same session preserves it.
- **Accessibility:** button label "Undo last rating"; after undo, focus the restored answer heading and announce "Rating undone. {English name}. Rate your recall." Ignore key auto-repeat.
- No redo in v1.

**Flip animation:** 3D Y-axis card flip, 300 ms, ease-out. Reduced motion: crossfade 150 ms, no rotation.

**Mobile: front** (shown after a previous rating, with the undo toast)
```
┌───────────────────────────────────────────────┐
│ [✕ End session]  ▓▓▓▓▓░░░░  5/18  [↶ Undo]    │
│ Rated Good.                       [Undo]      │
│ ┌───────────────────────────────────────┐     │
│ │ WHITE         [● Male | Female]       │     │
│ │                                       │     │
│ │                                       │     │
│ │       [ LIGHT-GRAY MANNEQUIN ]        │     │
│ │          correct form only            │     │
│ │                                       │     │
│ └───────────────────────────────────────┘     │
│           What's this pose?                   │
│             Tap to reveal                     │
│ [             Show answer             ]       │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
└───────────────────────────────────────────────┘
```
   (tab bar hidden in session)

**Mobile: back**
```
┌───────────────────────────────────────────────┐
│ [✕ End session]  ▓▓▓▓▓░░░░  5/18  [↶ Undo]    │
│ ┌───────────────────────────────────────┐     │
│ │ WHITE   [ LIGHT-GRAY MANNEQUIN ]      │     │
│ │             correct form              │     │
│ └───────────────────────────────────────┘     │
│ [[WANDA: flashcard_key_info.front]]           │
│ [Standing] [1 · Foundational]                 │
│ All levels are optional. Use                  │
│ modifications or skip any pose.               │
│ Difficulty does not indicate medical          │
│ clearance.                                    │
│ [[WANDA: flashcard_key_info.back]]            │
│   Cue: …                                      │
│   Cue: …                                      │
│   △ Caution: …                                │
│ △ [[WANDA: caution_flags]]                    │
│ See full pose ›                               │
│                                               │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
│                                               │
│ [ Again ] [ Hard ] [ Good ] [ Easy ]          │
└───────────────────────────────────────────────┘
```

**Desktop: front**
```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [✕ End session]     ▓▓▓▓▓▓▓▓▓░░░░░░░  5 / 18     [↶ Undo]                                                                  │
│                     ┌──────────────────────────────────┐                                                                   │
│                     │ WHITE          [● Male | Female] │                                                                   │
│                     │                                  │                                                                   │
│                     │      [ LIGHT-GRAY MANNEQUIN ]    │                                                                   │
│                     │         correct form only        │                                                                   │
│                     │                                  │                                                                   │
│                     └──────────────────────────────────┘                                                                   │
│                               What's this pose?                                                                            │
│                     [          Show answer             ]                                                                   │
│                        Space to flip · drag to rotate                                                                      │
│ Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness. Read safety notes ›      │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Desktop: back**
```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [✕ End session]     ▓▓▓▓▓▓▓▓▓░░░░░░░  5 / 18     [↶ Undo]                                                                  │
│ ┌──────────────────────────┐ [[WANDA: flashcard_key_info.front]]                                                           │
│ │ WHITE                    │ [Standing] [1 · Foundational]                                                                 │
│ │ [ LIGHT-GRAY MANNEQUIN ] │ All levels are optional. Use modifications                                                    │
│ │     correct form only    │ or skip any pose. Difficulty does not                                                         │
│ │                          │ indicate medical clearance.                                                                   │
│ │                          │ [[WANDA: flashcard_key_info.back]]                                                            │
│ │                          │   Cue: …                                                                                      │
│ │                          │   Cue: …                                                                                      │
│ │                          │   △ Caution: …                                                                                │
│ └──────────────────────────┘ △ [[WANDA: caution_flags]]                                                                    │
│                              See full pose ›                                                                               │
│                                                                                                                            │
│ [ Again ]       [ Hard ]       [ Good ]       [ Easy ]                                                                     │
│ Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness. Read safety notes ›      │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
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
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
│        Done                   │
└───────────────────────────────┘
```

**States:**
- Session summary, loading, and empty study states also show the short safety note (§11.5).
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
2. **Streak card:** current streak (large number + "days"), longest streak, and a 7-day mini row of dots (Mon–Sun of current week) showing practiced days. Copy under it: **"Any practice counts as a day, including a short session, modified or rest poses, or a flow. Each day counts once, no matter how long you practice. Stopping because of pain never takes away your progress."**
3. **Counts row:** four tiles — **Due**, **New** (not yet studied), **Learned**, **Mastered**. Definitions in §15.5.
4. **Practice heatmap:** calendar grid, GitHub-style. Mobile: last 12 weeks, 7 rows (days) × 12 columns (weeks), horizontally scrollable to 26 weeks. Desktop: last 26 weeks. Two states only: **no practice recorded** and **practiced**, so more minutes or poses don't appear as extra credit. Legend "No practice recorded ▢ ▣ Practiced". Month labels on top. Each cell has an accessible label/tooltip: "Tue, Dec 15: practiced" or "Tue, Dec 15: no practice recorded".
5. **Per-pose mastery list:** rows with thumbnail, name, mastery bar (0–100, §15.5), state label, next due. Sort control: "Due first" (default) / "Name" / "Mastery". Filter chips: All / Learning / Learned / Mastered / New. Tapping a row opens pose detail.
6. Link: "Export or import progress ›" → `/settings`.
7. Short safety note (§11.5), linking to the full disclaimer.

**Mobile**
```
┌───────────────────────────────────────────────┐
│ Progress                                      │
│ ╭──────────────────────────────────────╮      │
│ │ 🔥 4 days              Longest: 9    │       │
│ │ M ●  T ●  W ●  T ●  F ○  S ○  S ○    │      │
│ │ Any practice counts as a day:        │      │
│ │ a short session, modified or rest    │      │
│ │ poses, or a flow. Each day counts    │      │
│ │ once. Stopping because of pain       │      │
│ │ never takes away your progress.      │      │
│ ╰──────────────────────────────────────╯      │
│ [12 Due] [10 New] [18 Learned] [6 Mastered]   │
│ Practice days · last 12 weeks                 │
│ M ▢▣▢▣▣ ...                                   │
│   … (7 rows)                                  │
│ ▢ No practice recorded   ▣ Practiced          │
│ Pose mastery     [Due first ▾]                │
│ (All)(Learning)(Learned)(Mastered)(New)       │
│ [th] Pose name  ▓▓▓▓▓▓▓ 100%  Mastered        │
│ [th] Pose name  ▓▓░░░░░  30%  Learning        │
│ Export or import progress ›                   │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
├───────────────────────────────────────────────┤
│ [Home]  [Poses]  [Study]  [Progress]          │
└───────────────────────────────────────────────┘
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
│ Any practice counts as a day, including a short session, modified or     │
│ rest poses, or a flow. Each day counts once, no matter how long you      │
│ practice. Stopping because of pain never takes away your progress.       │
│ Practice days · last 26 weeks                                            │
│      Jul      Aug      Sep      Oct      Nov      Dec                    │
│ M  ▢▣▢▣▣▢▢▣▢▢▣▣▣▢▢▣▢▣▣▢▢▣▢▢▣▣▣▢▢▣▢▣▣▢▢▣▢▢▣▣▣▢▢                        │
│ …  (7 rows)                                                              │
│ ▢ No practice recorded  ▣ Practiced                                      │
│                                                                          │
│ Pose mastery               (All)(Learning)(Learned)(Mastered) [Due first▾]│
│ ┌──────┬──────────────────┬──────────────────┬──────────┬─────────────┐  │
│ │[th]  │ Pose name        │ ▓▓▓▓▓▓▓▓▓▓ 100%  │ Mastered │ in 21 days  │  │
│ │[th]  │ Pose name        │ ▓▓▓░░░░░░░  30%  │ Learning │ due today   │  │
│ └──────┴──────────────────┴──────────────────┴──────────┴─────────────┘  │
│ Educational use only, not medical advice. Never force a pose. Stop if    │
│ you feel pain or dizziness. Read safety notes ›                          │
└──────────────────────────────────────────────────────────────────────────┘
```

**States:** loading = skeletons. **Empty (no practice yet):** illustration + "Your progress will show up here." + "Start your first session". Error reading storage: "We couldn't read your saved progress." + "Try again" + "Export" disabled.

---

### 5.6 Flow Player (`/flows/:flowId`) — product v1.1 (not in v1)

Retained for product v1.1. Do not build or expose these screens in v1.

**Flow list (`/flows`):** cards with flow name, duration, pose count, difficulty, the difficulty explanation, and the short safety note. `[[WANDA: flow names, descriptions, sequencing]]`.

**Player blocks:**
- Top: ✕ Exit, flow name, "Pose 3 of 8".
- **Safety gate:** a flow, including a deep link to `/flows/:flowId`, requires the current safety acknowledgement before starting (§4.1).
- Viewer: same TalktoFit-style viewer (§13): light-gray male or female mannequin on white, working muscles highlighted red with a text legend, and any required props. Plays the approved **enter** clip, then loops the **hold** clip with continuous breathing (Cat–Cow: alternating loop); plays **exit** before moving on, or shows a still. Uses the body chosen in Settings. **Correct form only.** Drag to orbit.
- **Countdown ring** around a large time readout ("0:24"), or a linear timer bar under the viewer on small screens.
- Current pose name + the first item of the pose's `cues`.
- **Safety note** directly below the viewer in every state: the short safety note (§11.5), linking to the full disclaimer. Opening it pauses the flow.
- Exit menu: **Stop for safety** · **Exit flow** · **Keep going**. Either way of exiting preserves the day's practice credit.
- Next-up preview chip: thumbnail + name.
- Controls: ◀ Previous · ▶/❚❚ Pause · Next ▶. Speed not needed; optional "Hold longer +15 s".
- Phases: **Transition** (e.g. 5 s, label "Moving into…") → **Hold** (pose duration) → next. Optional **Get ready** 3-2-1 before the first pose.
- Audio: optional soft chime at transitions, off by default (respects silent use).

**Mobile — product v1.1**
```
┌───────────────────────────────────────────────┐
│ [✕] Flow name              Pose 3 / 8         │
│ ┌───────────────────────────────────────┐     │
│ │ WHITE                                 │     │
│ │       [ LIGHT-GRAY MANNEQUIN ]        │     │
│ │          correct form only            │     │
│ └───────────────────────────────────────┘     │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
│               0:24                            │
│              Holding                          │
│          english_name                         │
│      [[WANDA: cues[0]]]                       │
│ Next: [th] Next pose name                     │
│                                               │
│    [◀]     [❚❚ Pause]     [▶]                 │
│          Stop for safety                      │
└───────────────────────────────────────────────┘
```

**Desktop — product v1.1**
```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [✕ Exit]   Flow name                            Pose 3 / 8                                                                 │
│ ┌──────────────────────────────────────────┐  ┌──────────────────────┐                                                     │
│ │ WHITE                                    │  │ 0:24                 │                                                     │
│ │                                          │  │ Holding              │                                                     │
│ │          [ LIGHT-GRAY MANNEQUIN ]        │  │ english_name         │                                                     │
│ │             correct form only            │  │ [[WANDA: cues[0]]]   │                                                     │
│ └──────────────────────────────────────────┘  │ Next: Next pose name │                                                     │
│                                               └──────────────────────┘                                                     │
│ Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness. Read safety notes ›      │
│ ▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░ overall flow progress                                                                     │
│ [◀ Previous]   [❚❚ Pause]   [Next ▶]          [Stop for safety]                                                            │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
**States:** loading; paused overlay ("Paused" + "Resume"); complete screen; reduced motion = still images per pose with crossfade; screen wake lock requested during playback if supported (nice-to-have).

---

### 5.7 Settings & Data (`/settings`)

Sections:
1. **Study:** "New poses per day" stepper (default 5, range 0–20); "Max cards per session" (default 40).
2. **Display & motion:** "Animation" radio: *Follow system* (default) / *Always reduce motion* / *Always animate*. "Show 3D on flash cards" toggle (off = stills; useful on slow devices). **"3D body"** radio: *Male* (default) / *Female*; synced with the viewer's Male/Female toggle.
3. **Your data:** "Export progress" (downloads JSON), "Import progress" (file picker → preview → Replace / Merge), "Reset all progress" (destructive; confirm dialog typing is not required, but requires pressing "Reset everything").
4. **About:** **Safety notes** → `/safety` with the full safety disclaimer (§11.5); **Credits & licenses** → `/licenses` (§5.9); app version.
5. Short safety note (§11.5) at the bottom.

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
│ 3D body      (●) Male ( ) Fem │
│ YOUR DATA                     │
│ [ Export progress ]           │
│ [ Import progress ]           │
│ [ Reset all progress ]        │
│ ABOUT                         │
│ Safety notes ›                │
│ Credits & licenses ›          │
├───────────────────────────────┤
│ Educational use only, not     │
│ medical advice. Never force a │
│ pose. Stop if you feel pain   │
│ or dizziness. Read safety     │
│ notes ›                       │
│ [Home] [Poses] [Study] [Prog] │
└───────────────────────────────┘
```
Desktop: same sections in a single centered column, max-width 640px.

---

### 5.8 No safety-approved clip (v1 launch state)

Only Wanda's finished poses, up to 36, ship as flash cards at launch. Availability is checked **for the selected body**. A published pose is **playable in 3D** only when that body's approved clip set exists: Claude approved it against the animation safety checklist in `poses.md` §6, and both the **enter** and **hold** clips exist (Cat–Cow: **enter** and **alternate**). If the status is `none`, `draft`, or `pending-review`, or the clip data is missing, show the **no-clip state**. Do not load or render unapproved clips in production.

This is a normal content state, not an error: no retry button, no warning color, no loading label.

| | **No clip yet** | **Reduced motion** | **3D error** |
|---|---|---|---|
| Cause | No safety-approved clip exists for the selected body | User prefers reduced motion (system or Settings) and an approved clip exists for that body | Approved clip exists but WebGL or loading failed |
| Pose detail visual | One still image of the held pose for the selected body | Still images, starting with the held pose | One still image for the selected body |
| Pose detail controls | **Hidden**: no play/pause, scrubber, frame counter, speed, reset, orbit, zoom, or keyframe navigation. The Male/Female toggle remains **if the other body has an approved clip**, so the user can switch to it | **Previous / next keyframe** buttons and step label remain; switching frames changes the still instantly. Male/Female toggle switches to that body's approved stills | Hidden |
| Muscle tags | Written list of working and stretched muscles; no glow interaction | Tags remain interactive by hover, keyboard focus, or tap. Default stills are replaced instantly by matching highlighted stills if available; otherwise the approved default still remains and a text legend below names the active muscle(s) | Written list of working and stretched muscles |
| Correct / wrong form | Hidden; all mistakes remain readable as text in Common mistakes | Correct form by default. Wrong form shows the selected approved variant's **still image**, with no transition, plus the persistent warning and correction | Hidden; all mistakes remain readable as text |
| Note below the image | "Animation coming later. Showing a still image." | "Reduced motion: showing still frames." | "3D view unavailable. Showing a still image." |
| Flash card front and back | Same correct-form still on both sides; note shown on both | Correct-form still image; no "coming later" note | Correct-form still image + error caption |
| Keyframes list on detail | Plain text list; not interactive | Each item shows its corresponding still | Plain text list |
| Props | Default still shows any props used by the default pose; written modifications remain | Keyframe stills show the same props; approved modifications can show their modified stills; written modifications remain | Default still shows its props; written modifications remain |
| Motion setting | Cannot be overridden by "Always animate" | Plays 3D if the user chooses "Always animate" | — |

**Shared layout**
- All stills use the same smooth light-gray male or female mannequin, soft studio light, contact shadow, and red muscle highlights on **plain white `#FFFFFF`**, including in dark mode. Keep the same frame size and radius as the 3D viewer so the layout doesn't shift. Image uses `object-fit: contain` and is centered.
- Place the note **below the image, outside the frame**, in Caption style (12/16), `ink-muted`.
- The short safety note (§11.5) appears directly below every still and every animation, on detail, both sides of flash cards, and flows.
- Caution badge strip remains visible on detail; on flash cards, caution badges remain on the back.
- **Pose detail:** title, content, and **"Study this pose"** work as usual.
- **Flash cards:** tapping the still image on the front still flips the card. Show answer, grading, and scheduling are unchanged. The front must not reveal the pose name in the image, alt text, or note.
- **Accessibility:** `<img>` alt text comes from `media.altText`, mapped from Wanda's `alt_text`. Flash-card front and back use the same description; the front must not add the pose name. Every correct-form view uses `media.altText` as stored. Wrong-form stills and 3D views use the wrong-form alt text in §10.5.
- **Precedence:** no clip yet → reduced motion → user disabled 3D on flash cards → 3D error → 3D. If a pose has no clip and the user prefers reduced motion, show the no-clip state and note only.
- When an approved clip is published in a later build, the same pose card keeps its SRS progress and starts using 3D automatically.
- **Flow player (if shipped):** a flow step with no approved clip shows the same still image and note; the timer continues.

**Pose detail: no clip yet**
```
┌───────────────────────────────────────────────┐
│ [←] Pose name                    [⋯]          │
│ ┌───────────────────────────────────────┐     │
│ │ WHITE                                 │     │
│ │    [ STILL: LIGHT-GRAY MANNEQUIN ]    │     │
│ │                                       │     │
│ │        (no viewer controls)           │     │
│ └───────────────────────────────────────┘     │
│ Animation coming later.                       │
│ Showing a still image.                        │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
│ △ [[WANDA: caution_flags]]                    │
│ Pose name                                     │
│ ...                                           │
│ [            Study this pose          ]       │
└───────────────────────────────────────────────┘
```

**Flash card front: no clip yet** (the back uses the same still and note, with no controls)
```
┌───────────────────────────────────────────────┐
│ [✕ End session]  ▓▓▓▓▓░░░░  5/18  [↶ Undo]    │
│ ┌───────────────────────────────────────┐     │
│ │ WHITE                                 │     │
│ │    [ STILL: LIGHT-GRAY MANNEQUIN ]    │     │
│ │       (correct form; no controls)     │     │
│ └───────────────────────────────────────┘     │
│ Animation coming later.                       │
│ Showing a still image.                        │
├───────────────────────────────────────────────┤
│           What's this pose?                   │
│ [             Show answer             ]       │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
└───────────────────────────────────────────────┘
```

**Pose detail: reduced motion, for comparison**
```
┌───────────────────────────────────────────────┐
│ ┌───────────────────────────────────────┐     │
│ │ WHITE           [● Male | Female]     │     │
│ │    [ STILL: LIGHT-GRAY MANNEQUIN ]    │     │
│ │       [◀]  Keyframe 2 of 4   [▶]      │     │
│ │ (● Working muscles) (◌ Stretched)     │     │
│ │ [[WANDA: muscles_working]]            │     │
│ │ [● Correct form | Wrong form]         │     │
│ └───────────────────────────────────────┘     │
│ Reduced motion: showing still frames.         │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
└───────────────────────────────────────────────┘
```

---

### 5.9 Licenses (`/licenses`)

Linked from **Settings → About → Credits & licenses**. Available without the safety acknowledgement. Single centered column on mobile and desktop, max-width 640px, using the normal page chrome.

- `h1`: **Licenses**.
- `h2`: **TalktoFit 3D Exercises**, with a link to https://cihataykas.github.io/talktofit-3d-exercises/. Reproduce the complete notice below as selectable text, preserving line breaks with wrapping on narrow screens:

```text
MIT License

Copyright (c) 2026 Mustafa Cihat Aykaş

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- `h2`: **Other open-source software and fonts**: notices for three.js, React, fonts, icons, and any other distributed libraries. Include the gym3d MIT notice only if any gym3d equipment is distributed.
- Short safety note (§11.5).

**Mobile**
```
┌───────────────────────────────────────────────┐
│ [← Settings] Licenses                         │
│ TalktoFit 3D Exercises                        │
│ MIT License                                   │
│ Copyright (c) 2026 Mustafa Cihat Aykaş        │
│ [ Full MIT permission and warranty            │
│   notice, reproduced verbatim ]               │
│ Other open-source software & fonts            │
│ [ three.js, React, and other notices ]        │
│ Educational use only, not medical advice.     │
│ Never force a pose. Stop if you feel pain     │
│ or dizziness. Read safety notes ›             │
├───────────────────────────────────────────────┤
│ [Home]  [Poses]  [Study]  [Progress]          │
└───────────────────────────────────────────────┘
```

Desktop: same content in one centered column under the top header.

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
| `SpeedControl` | detail | segmented 1× / 0.5× | selected |
| `BodyToggle` | detail, study, settings | Male / Female | selected, focus |
| `MuscleTags` | detail | working, stretched, resting | default, hover, focus, pinned |
| `FormToggle` | detail | correct form, wrong form; one pill per approved mistake | correct, wrong, transitioning |
| `SafetyAcknowledgement` | all first-practice gates | dialog, mobile full-screen sheet | open, acknowledged |
| `StepList` | detail | — | collapsed/expanded (mobile) |
| `ContentSection` | detail | cues, common mistakes, modifications, contraindications, easier, harder, keyframes, caution flags, benefits | collapsed/expanded; hidden if empty |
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
| `SafetyNote` | every screen, both sides of flash cards, every animation and still | short, full | — |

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
- Viewer height: pose detail mobile 4:5, capped at 60vh; desktop 4:3 within its column. Flash-card viewers on mobile may be square to leave room for the card content.
- Phone viewer controls stack within the white panel; muscle tags and mistake pills wrap onto new lines. The wrong-form warning wraps fully and is never truncated.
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
| Viewer (focused) | **[** / **]** | Speed 0.5× / 1× |
| Viewer (focused) | **0** or **R** | Reset view |
| Viewer muscles | **Tab / Shift+Tab** | Move through muscle group controls and muscle tags; focusing a tag highlights that muscle |
| Viewer muscle tag | **Enter / Space** | Pin / unpin that muscle |
| Viewer form and body toggles | **Tab**, then **Enter / Space** | Choose Male / Female, Correct form / Wrong form, or a mistake pill |
| Viewer scrubber | **← / →**, **Home / End** | Previous / next frame; first / last frame |
| Safety acknowledgement | **Tab / Shift+Tab** | Move only within the dialog; Esc does not dismiss it |
| Viewer, reduced-motion still mode | **,** / **.** | Previous / next still frame |
| Flow player | **Space** | Pause / resume |
| Flow player | **← / →** | Previous / next pose |
| Flow player | **Esc** | Exit flow |
| Global | **Tab / Shift+Tab** | Move focus; visible focus ring |
| Global | **?** | Open shortcut help dialog (nice-to-have) |

When focus is on a button, link, or scrubber, native activation keys (Enter, Space, and slider arrows) operate that control only and don't also trigger a screen-wide shortcut. Activating the safety link never flips a flash card.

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
- Dialogs trap focus, close on Esc, return focus to the trigger. Exception: the safety acknowledgement can't be dismissed with Esc; use **Not now** to return Home (§4.1).

### 10.4 Motion & reduced motion
- Honor `prefers-reduced-motion: reduce`, plus the in-app override in Settings (§5.7).
- If the pose has no safety-approved clip, use the no-clip state (§5.8) instead.
- **Reduced-motion mode for 3D:** replace animation with **still images of the pose** (caption: "Reduced motion: showing still frames.") in the same light-gray-on-white style. On Pose detail, show the held pose still with step buttons ◀ ▶ that swap between **static key frames** (one per step, from that body's `keyframes[].stillUrl`), with the step label announced. Orbit is disabled; still images only. Muscle tags, body toggle, and correct/wrong form behave as in §5.8. Wrong-form stills always keep the warning and correction. No auto-play anywhere.
- Flash card front uses the still image. Flip becomes a 150 ms crossfade.
- Flow player uses stills with crossfades; timers still run (timers are not motion) but the countdown ring updates once per second without animation.
- Skeleton shimmer, parallax, and auto-rotate are disabled.

### 10.5 3D viewer screen-reader support
- The image wrapper (not the whole viewer panel) has `role="img"`. Its accessible name is `media.altText`, which is copied from Wanda's required `alt_text`. Controls, muscle tags, the legend, and warnings are separate siblings outside that image wrapper.
- **Wrong-form alt text:** **`Don't do this — wrong form. {correction} {description}`**, for both 3D and still images. The description is the variant's own approved description if the animation pipeline provides one; otherwise it names the selected mistake. Format: `Don't do this — wrong form.` + space + `wrong_form_variants[i].correction` + space + description.
- Update the accessible name whenever the form changes. Selecting wrong form announces the warning and correction once through a polite live region; the visible warning itself is persistent text.
- The `<canvas>` is `aria-hidden="true"`; the wrapper carries the label.
- Controls are real `<button>`s / `<input type="range">` with labels: "Play animation", "Pause animation", "Replay", "Previous step", "Next step", "Playback speed", "Reset view", "Animation timeline", "Male", "Female". The scrubber's `aria-valuetext` is "Frame 42 of 240". The frame counter doesn't announce every frame.
- Muscle highlighting never relies on red alone: use text legends, solid versus hatched patterns, and selected-chip indicators (§13.1).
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
- Heatmap cells are not individually tabbable; the heatmap is a `<figure>` with a summary ("Practice over the last 12 weeks: practiced on 31 days") and a visually hidden table alternative.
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
| study.endConfirm.body | Your practice so far is saved. Stopping for pain or discomfort won't affect your streak. |
| study.endConfirm.confirm / cancel | End session / Keep studying |
| study.seePose | See full pose |
| study.undo | Undo |
| study.undoToast | Rated {grade}. |
| detail.noClip | Animation coming later. Showing a still image. |
| detail.reducedMotion | Reduced motion: showing still frames. |
| difficulty.1 / 2 / 3 | 1 · Foundational / 2 · Beginner / 3 · Optional progression — learn the easier pose first |
| difficulty.note | All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance. |
| detail.studyPose | Study this pose |
| detail.addToReview | Add to review |
| detail.suspend | Suspend from reviews |
| detail.resume | Resume reviews |
| detail.play / pause | Play / Pause |
| detail.resetView | Reset view |
| detail.speed | Speed |
| detail.body | Male / Female |
| detail.frame | Frame {current} / {total} |
| detail.working | Working muscles |
| detail.stretched | Stretched muscles |
| detail.correct | Correct form |
| detail.wrong | Wrong form |
| detail.wrongWarning | Don't do this — wrong form |
| detail.backCorrect | Back to correct form |
| detail.props | Props: {list} |
| detail.logPractice | Log practice |
| safety.stop | Stop for safety |
| safety.stopped | Practice saved. Take your time and rest. |
| safety.ackNote | Acknowledging this note does not mean you have medical clearance to practice. |
| safety.ack | I understand — continue |
| settings.licenses | Credits & licenses |
| detail.rotateHint | Drag to rotate · Pinch to zoom |
| sections | Cues · Common mistakes · Modifications · Contraindications · Easier variations · Harder variations · Keyframes · Caution flags · Benefits |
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
| progress.streak.explanation | Any practice counts as a day, including a short session, modified or rest poses, or a flow. Each day counts once, no matter how long you practice. Stopping because of pain never takes away your progress. |

### 11.3 Home page copy (draft by Emma; claims-free, for Noah/Wanda review)

**First run**
- Headline: **Learn yoga poses, one card at a time.**
- Body: Short, calm review sessions with a 3D guide you can turn around to see every angle. A few minutes a day is enough.
- Primary button: **Start with 5 poses**
- Secondary link: **Browse poses**
- Safety line: Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness. Read safety notes ›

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

**Short note (every screen):**
Educational use only, not medical advice. Never force a pose. Stop if you feel pain or dizziness. Read safety notes ›

Use this sentence exactly. **"Read safety notes ›"** is a link to `/safety`, which shows the full disclaimer. In an active study session or flow, activating the link opens the same full disclaimer in a dialog over the current screen (pausing animation and any flow timer); closing it returns to the same place. On other screens it navigates to `/safety`. The dialog also offers a direct link to `/safety`.

Render one shared **SafetyNote** component on Home, Library, Pose detail, both sides of every flash card, session summaries, Progress, Flow list and Flow player, Settings, Licenses, and Safety notes. Show it directly below or beside **every animation and every still representation of an animation**, including reduced-motion, no-clip, wrong-form, modified, and error states.

**Full disclaimer:** render the following text from [`poses.md`](../../content/poses.md) §1 word for word. Store it as `SafetyContent.disclaimer` in the build; increment `DISCLAIMER_VERSION` when it changes.

> This website is for education only and does not provide medical advice. Talk to your doctor before starting yoga if you have a heart condition, high or low blood pressure, an eye condition such as glaucoma or a retinal problem, a spine or joint problem, a recent surgery or injury, or if you are pregnant.
>
> Stop and rest if you feel pain, dizziness, chest pain or pressure, shortness of breath, or a racing or irregular heartbeat. Seek emergency help for severe or persistent symptoms.
>
> Never force a pose. A gentle stretch is okay; sharp, pinching, or joint pain is a signal to ease out. Breathe continuously and comfortably throughout your practice.

**Acknowledgement dialog** (before any first practice, §4.1)
```
┌─────────────────────────────────────────┐
│ Before you practice                     │
│                                         │
│ [[WANDA: poses.md §1 full disclaimer,   │
│   all three paragraphs, word for word]] │
│                                         │
│ Acknowledging this note does not mean   │
│ you have medical clearance to practice. │
│ [      I understand — continue       ]  │
│                Not now                  │
└─────────────────────────────────────────┘
```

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
| `accent` | `#C97B5A` | Decorative warm accent (illustrations) | decorative only, not for text |
| `accent-ink` | `#8A5A2B` | Warm text accent if needed | on bg 5.35:1 |
| `grade-again` | `#9C4A3C` | Again button | white text 6.07:1 |
| `grade-hard` | `#8A5A2B` | Hard button | white text 5.9:1 |
| `grade-good` | `#2F6B57` | Good button | white text 6.25:1 |
| `grade-easy` | `#3D6B8A` | Easy button | white text 5.72:1 |
| `caution-bg` | `#FBEFD9` | Cautions card background | |
| `caution-ink` | `#7A4B12` | Cautions text/icon | on caution-bg 6.49:1 |
| `danger` | `#9C4A3C` | Destructive actions | white 6.07:1 |
| `viewer-bg` | `#FFFFFF` | Viewer panel and stills, in light and dark themes | |
| `viewer-body` | `#C9C9C9` | 3D mannequin | |
| `viewer-working` | `#D7262F` | Working muscles | always paired with a text legend |
| `viewer-stretched` | `#E0581A` | Stretched muscles, hatched or dashed | always paired with a text legend |
| `focus` | `#1F5FA8` | Focus ring | ≥ 3:1 on bg and surface |
| `heat-0` | `#EDE9E1` | Heatmap: no practice recorded | |
| `heat-4` | `#2F6B57` | Heatmap: practiced (any practice; one color for every practiced day) | |

Mastery dots: New `#7A827C` (hollow ring), Learning `#8A5A2B`, Learned `#3D6B8A`, Mastered `#2F6B57` (filled + check). Always paired with a text label where space allows; in tiles, expose the label to screen readers.

**Dark theme — optional in v1, only if cheap.** Implement by overriding the same CSS custom properties inside `@media (prefers-color-scheme: dark)` and setting `color-scheme: light dark`. Follow the system setting live; no manual toggle. Use `on-primary` for text and icons on primary, grade, and filled destructive buttons (white in the light theme, `#1C2421` in dark). In dark mode, keep the entire viewer panel, 3D scene, thumbnails, flash-card visuals, and pre-rendered stills **plain white `#FFFFFF`**. Scope the light-theme color tokens and `color-scheme: light` to the viewer panel so its controls and warnings remain readable. The surrounding page uses the dark tokens. Replace light shadows with 1px `border` on dark cards. Mastery dots in dark mode use `border-strong` (new), `grade-hard` (learning), `grade-easy` (learned), and `primary` (mastered), always with text labels. If the theme is too costly for v1, ship light only.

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

The viewer follows the look of [TalktoFit 3D Exercises](https://cihataykas.github.io/talktofit-3d-exercises/) (see `../talktofit-notes.md`). This applies **only inside the viewer panel**. The page around it keeps the palette, typography, and navigation in §12.

### 13.1 Scene feel, muscles & props

| Element | Spec |
|---|---|
| **Background** | Plain white `#FFFFFF` (`scene.background`). No gradient. **Stays white in dark mode**, as do the viewer panel and all still images. Viewer frame has `radius-xl` and clips the canvas; in dark mode add a 1px border around the panel. |
| **Floor** | Invisible or white floor that only shows the contact shadow; a very light gray mat is acceptable where Wanda's floor-contact notes require a mat. No colored discs. |
| **Key light** | Soft directional neutral white `#FFFFFF`, intensity ≈ 1.8, from front-left-above [3, 5, 4]. |
| **Fill light** | Hemisphere light: sky `#FFFFFF`, ground `#E8E8E8`, intensity ≈ 1.0. |
| **Rim light** | Subtle neutral `#FFFFFF`, intensity ≈ 0.4, from back-right, to separate the light-gray body from white. |
| **Environment** | Neutral studio lighting at low intensity (≤ 0.3), if used. No colored HDRIs. |
| **Shadows** | Soft contact shadow generated by the TalktoFit player: opacity ≈ 0.25, soft blur, color `#333333`, plus smaller contact shadows under hands, feet, and props. |
| **Muscles** | Working: solid red `#D7262F` with a subtle red emissive glow. Stretched: red-orange `#E0581A` with a hatched pattern or dashed outline. See below. |
| **Tone mapping** | Neutral or `ACESFilmicToneMapping`, adjusted so the background renders pure white. Output color space sRGB. |
| **Anti-aliasing** | `antialias: true`; DPR clamped to `[1, 2]`. |

**Muscle highlights (decided by Wanda)**
- **Default:** working muscles (`muscles_working`) glow red. The viewer shows a text legend in the canvas corner: **● Working muscles** followed by the active muscle names.
- **Muscle tags:** chips are real `<button type="button">` elements, pill-shaped, min height 44px, white background, 1px `#7A827C` border, `#1F2A26` text, 14px. Working chips carry a solid-dot icon; stretched chips carry a dashed-circle icon. Chips wrap onto multiple lines.
- **Hover / focus:** hovering a chip **or moving keyboard focus to it** (Tab / Shift+Tab) highlights that muscle group and shows its name in the canvas legend, e.g. **Working: Quads** or **Stretched: Hamstrings**. Keyboard focus also shows the standard visible focus ring (`#1F5FA8` on the white panel). Leaving with the pointer clears the pointer highlight; moving focus away clears the focus highlight. The active highlight priority is keyboard focus → pointer hover → pinned selection → default.
- **Select / touch:** clicking, tapping, or pressing Enter or Space pins that chip (`aria-pressed="true"`); activating it again unpins it. This gives touch users the same behavior as hover.
- **Stretched muscles:** not shown by default. The **Stretched muscles** tab shows all stretched muscles; hovering or focusing a stretched-muscle tag also shows that muscle.
- **Both visible together:** solid fill = working; hatched fill or dashed outline = stretched. Always include a text legend with both entries. A muscle listed in both groups is highlighted as whichever tag is active.
- **Accessibility:** red is never the only cue. Every highlight has the visible text legend, distinct fill patterns, and the chip's own text. Each chip's accessible name is, for example, "Quads, working muscle"; its `aria-describedby` points to the legend. Don't announce every hover automatically; the focused chip itself provides the information.
- **None values:** `none (rest)` → no working-muscle glow; show the text "Resting pose". `none (no primary stretch)` → show "No primary stretch". Neither renders a highlight chip.
- **Side:** mirrored clips mirror the highlights.
- **Motion:** highlight changes are an instant or 120 ms fade; reduced motion uses an instant change. No pulsing.

**Props**
- v1 models at least a **block** and a **strap**; add a **cushion/bolster** (also reused for folded blankets), a stable **chair**, and a **wall** where possible (`poses.md` §4, "Props for 3D views").
- Render props as simple matte shapes in neutral mid-gray (`#8C8C8C` to `#A6A6A6`), distinct from the light-gray body and from red muscle highlights. The wall is a plain light-gray plane with a subtle edge; the strap is a flat band.
- Props appear in the default animation or in a modified view when Wanda's content uses them. List visible props under the canvas ("Props: Block"). If a prop needs a safe setup that Wanda's text does not describe, a short note next to the viewer says how, such as the stacked blocks in Child's Pose. Props stay stable and must not intersect the body.
- **Always keep the written modification**, whether or not a prop is modeled. If a prop or modification isn't modeled, show the full written modification and don't animate a body resting on an invisible prop.

### 13.2 Camera defaults
- Perspective camera, **FOV 35°**.
- Default **3/4 front view**: azimuth **35°**, elevation **12°**.
- Target: the figure's visual center, computed from the posed bounding box.
- Distance: fit the whole figure and its props plus ~12% padding. Use the same framing for male and female where possible.
- Per-pose overrides in `media.camera`.
- Drag to orbit; pinch or wheel to zoom. Orbit limits: polar angle 30°–100° from vertical; zoom 0.6×–1.8× of default distance; damping on (`enableDamping`, factor 0.08).
- Preserve the camera when switching between correct and wrong form unless the per-variant data specifies another angle.
- Study cards use the same camera as detail.

### 13.3 Character art direction

Concept: [character-concept.png](character-concept.png) (SVG illustration, direction reference only).
**Two smooth anatomical mannequins from TalktoFit: male and female**, with a toggle between them.

- **Proportions:** realistic adult male and female anatomy, with readable muscle surfaces. No exaggerated bodybuilding.
- **Face and hair:** smooth, minimal anatomical head; no realistic facial detail.
- **Material:** smooth light gray `#C9C9C9`, matte to satin (MeshStandardMaterial, roughness ≈ 0.55–0.7, metalness 0). Not greige; no colored outfit. Any existing neutral coverage on the TalktoFit model stays the same light gray so muscle areas remain readable.
- **Hands/feet:** preserve the TalktoFit model. It has no separate toe joint; follow the "Animation floor-contact notes" in `poses.md`.
- **Silhouette:** joints and muscle groups must read clearly from any angle against white.

### 13.4 Technical budget & rig
| Item | Requirement |
|---|---|
| Format | **TalktoFit TTF1**, one motion file per pose and body (`<poseId>-male.bin`, `<poseId>-female.bin`), with shared male and female body rigs (§13.5). Each file stores entrance, breathing-hold, and exit frame ranges. Preserve muscle regions used for highlighting. Lazy-load only the selected body. |
| Poly budget | Prefer ≤ 50k triangles per body; keep the existing TalktoFit body if simplifying would damage muscle regions, and simplify only if mobile performance requires it. |
| File size | Each body ≤ 1.5 MB compressed is a target; each pose clip ≤ 300 KB is a target. Load only one body and the current pose initially. |
| Draw calls | Keep low; prefer one material with shader-based muscle highlighting. |
| Rig | **TalktoFit's existing male and female rigs.** Keep bone names stable. The model has no toe joint. |
| Root motion | Figure and props stay centered in frame. Check floor and prop contact on both bodies throughout every clip. |
| Animation | Skeletal clips at 30 fps, which drives the frame counter. |
| Performance target | 60 fps on a mid-range phone, ≥ 30 fps minimum. Pause rendering when the tab is hidden; use `frameloop="demand"` when paused and not orbiting. |

### 13.5 Animation clips & naming
**Production pipeline (decided):**
1. **A TalktoFit-format fixture may be used in development and tests**, stored outside production assets. Production only plays safety-approved clips; poses without one show the no-clip state (§5.8).
2. **Generate each pose from Wanda's `keyframes` and hold times on TalktoFit's male and female bodies**, using TalktoFit's Python motion solver. No video or motion capture is used.
3. **Approval is per body:** Claude, who took over the safety sign-off from the AI role Wanda on December 31, 2026, must sign off separately, in a session that Noah asks for and against `poses.md` §6, on every correct-form clip, every modified clip, and every wrong-form variant, for both the male and female bodies, before learners can see it. Since January 1, 2027 a fresh Claude subagent that did not build the clip does this for every pose, without a session that Noah opens.

**Playback approach (decided): entrance, then breathing hold.** Each pose plays its **enter** clip once to move into the pose, then seamlessly switches to a looping **hold** clip with subtle, continuous breathing.

```
pose__<poseId>__enter                  # plays once: starting position → held pose; clamp on last frame
pose__<poseId>__hold                   # seamless loop: continuous breathing in the held pose
pose__<poseId>__exit                   # separate slow exit when leaving the pose
pose__<poseId>__<clip>__left           # mirrored version for one-sided poses
pose__<poseId>__wrong__<variantId>     # wrong-form variant
pose__<poseId>__mod__<modificationId>  # approved modification, e.g. with a block or strap
pose__cat-cow__alternate               # Cat–Cow only: continuous Cow ↔ Cat alternation
```

Store male and female versions separately in `<poseId>-male.bin` and `<poseId>-female.bin`; clip names are the same within each body.

- `poseId` is the kebab-case id from content (e.g. `pose__warrior-ii__enter`).
- **Building the clips:** start and entry frames go into **enter**; the held-pose frame defines **hold**, whose duration follows Wanda's hold time; exit frames go into **exit**. Use smooth ease-in and ease-out.
- **Matching seams:** the last frame of **enter** exactly matches the first and last frames of **hold**, including props. Play **exit** only as a separate, slow exit when leaving the pose; never jump from the hold to another clip.
- **Pose detail:** auto-play **enter** once, then repeat **hold** until the user pauses or leaves. Never show breath-retention cues.
- **Cat–Cow exception:** Cat–Cow alternates between Cow (inhale) and Cat (exhale) and has no static hold. It plays the short entrance/start into tabletop, then loops `pose__cat-cow__alternate`: Cow → Cat → neutral, with continuous breathing. In the media schema, store this alternating loop in the `hold` field and set `media.playback = "alternate"`. Flash cards for Cat–Cow play the same alternating loop; its still images show one representative frame, and reduced motion steps through the keyframes.
- **Pause / speed / timeline:** pause and speed (1×, 0.5×) apply to all clips. Add a small **Replay** control to restart the entrance; previous/next keyframe navigation is also available through the Keyframes list and keyboard shortcuts (§9). The timeline shows **enter** followed by one **hold** (or **alternate**) cycle; the playhead repeats within the looping segment. Restarting from the beginning plays **enter** again. Frame counter: `current frame / total frames` at 30 fps.
- **Wrong form:** default to correct form. Choosing **Wrong form** shows a pill for each approved `wrong_form_variants` item, labeled with its `label`, and selects the first one. Selecting any pill shows that one variant only; the selected pill has a check mark and `aria-pressed="true"`. Transition slowly from the correct held pose over 2–3 seconds, keeping breathing continuous. Highlight only the relevant stressed area in red, with the text legend **"Stressed area: {area}"**. The area says what is marked, such as "lower ribs and lower back". The warning **"Don't do this — wrong form"** and Wanda's `correction` appear before the transition starts and remain visible the entire time wrong form is shown, including while paused or scrubbing. Switching back to correct form removes the warning. Leaving the page or opening another pose resets to correct form.
- **Text-only mistakes:** `text_only_mistakes` are listed as text only and never generate a 3D view.
- **Flash cards and thumbnails:** **correct form only**. No wrong-form toggle, no wrong-form stills. Flash cards show the held pose with the **hold** loop on both sides (Cat–Cow: alternating loop).
- **Reduced motion:** do not play clips; show still frames (§10.4).
- **No clip:** if the selected body's **enter** or **hold** (or Cat–Cow alternate) clip is missing or unapproved, show the no-clip state (§5.8).
- **Keyframes:** each keyframe stores `clip` and `time`, seconds from the start of that clip.

### 13.6 Character sources & license notes
| Option | Use | License notes |
|---|---|---|
| **TalktoFit 3D Exercises** — **decided** | Male and female anatomical bodies, muscle regions, and viewer reference. https://cihataykas.github.io/talktofit-3d-exercises/ | **MIT License, Copyright (c) 2026 Mustafa Cihat Aykaş.** Reproduce the full copyright and permission notice on `/licenses` (§5.9). Body models were generated by the TalktoFit author with Tripo on a paid plan, per the repository's provenance notes. |
| TalktoFit gym equipment | Not needed; yoga block, strap, and other props are simple modeled shapes. | If any gym3d equipment is ever included, also carry its MIT notice (Copyright (c) 2026 devteamdrew). |
| Development fixture | Development builds only. | Not shipped to learners. |

This TalktoFit art direction replaces the previous Quaternius character. Don't use the TalktoFit name or logo as site branding.

### 13.7 Still images
Each published pose needs, for each body, stills for thumbnails and posters: `thumbnailUrl` (square, 512²) and `posterUrl` (held pose, 1024²). Poses with approved clips also need one still per keyframe for reduced motion, plus a still for each approved wrong-form variant and modified view used in reduced motion. **Thumbnails and all flash-card images show correct form only.** Render them with the same camera and lighting on white, with the default working-muscle highlight, to WebP. Store under `/public/poses/<poseId>/<male|female>/`. **Every published pose ships with a poster and thumbnail at launch**, including poses without a clip; render those from Wanda's held-pose keyframe and have Claude review the still.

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
  /** Male still image for reduced-motion mode; per-body stills are in media keyframeStillUrls. */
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

export type Body = "male" | "female";
export type AnimationStatus = "none" | "draft" | "pending-review" | "approved"; // only "approved" may play
export type PropType = "mat" | "block" | "strap" | "bolster" | "chair" | "wall";

export type MuscleGroup =
  | "Glutes" | "Core" | "Quads" | "Hamstrings" | "Front Delts" | "Upper Back"
  | "Triceps" | "Traps" | "Biceps" | "Calves" | "Forearms" | "Lower Back"
  | "Chest" | "Lats" | "Adductors" | "Rear Delts" | "Side Delts" | "Hip Flexors"
  | "Obliques" | "Abductors" | "Tibialis" | "Neck";

export interface WrongFormVariant {
  label: string;                 // W short pill label
  source_mistake: string;        // W exact item from common_mistakes
  animation: string;             // W mild movement description
  correction: string;            // W
}

/** Frame range within a TTF1 clip, 0-based and inclusive. */
export interface ClipRange {
  startFrame: number;
  endFrame: number;
}

/** Media for one body. Every approval below is specific to this body. */
export interface BodyMedia {
  animationStatus: AnimationStatus; // A + Claude's approval
  animationUrl?: string;         // A TTF1: <poseId>-male.bin or <poseId>-female.bin
  fps?: 30;
  playback?: "hold" | "alternate"; // A alternate only for cat-cow
  clips?: {
    enter: ClipRange;            // A
    hold: ClipRange;             // A Cat–Cow: alternating loop
    exit?: ClipRange;            // A
  };
  mirrored?: {                   // A separately approved left side
    animationStatus: AnimationStatus;
    animationUrl: string;
    clips: { enter: ClipRange; hold: ClipRange; exit?: ClipRange };
  };
  props?: PropType[];            // A props visible in the default animation
  thumbnailUrl: string;          // A required; correct form only
  posterUrl: string;             // A required; correct held pose
  keyframeStillUrls?: string[];  // A one per keyframe, same order
  wrongForms?: {
    variantIndex: number;        // A index into Pose.wrong_form_variants
    animationStatus: AnimationStatus; // A separate approval for this body
    animationUrl: string;
    region: string;              // A stressed area to highlight
    stillUrl?: string;           // A required for reduced motion
  }[];
  modifications?: {
    modificationIndex: number;   // A index into Pose.modifications
    animationStatus: AnimationStatus;
    animationUrl: string;
    clips: { enter: ClipRange; hold: ClipRange; exit?: ClipRange };
    props: PropType[];
    stillUrl?: string;
  }[];
  camera?: CameraPreset;         // A
}

export interface PoseMedia extends BodyMedia {
  /** Top-level media fields describe the default male body. */
  /** Screen-reader description: copy verbatim from Pose.alt_text. Required. */
  altText: string;               // W
  /** Female media, approved independently. */
  female?: BodyMedia;            // A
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
  muscles_working: MuscleGroup[] | "none (rest)"; // W
  muscles_stretched: MuscleGroup[] | "none (no primary stretch)" | "none (rest)"; // W
  wrong_form_variants: WrongFormVariant[]; // W 1–3; [] only if poses.md explicitly says none
  text_only_mistakes: string[];          // W "none" in poses.md becomes []
  summary: string;                       // W one sentence
  benefits: string[];                    // W 2–3
  flashcard_key_info: {                  // W
    front: string;                       // English and Sanskrit names
    back: string[];                      // 1–2 "Cue: …" lines + one "Caution: …" line
  };
  alt_text: string;                      // W 1–2 neutral sentences
  contentStatus: "draft" | "finished";   // W only finished poses are published
  order: number;                         // E default: order in poses.md
  media: PoseMedia;                      // A
}

export const STARTER_DECK = [
  "mountain-pose", "tabletop", "cat-cow", "tree-pose", "warrior-ii",
  "easy-pose", "bound-angle", "knees-to-chest", "supine-twist", "savasana"
] as const;

export interface SafetyContent {
  disclaimerVersion: number;     // E increment whenever the full disclaimer changes
  disclaimer: string[];          // W poses.md §1 paragraphs, verbatim
  shortNote: string;             // §11.5, verbatim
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

**Flash-card back:** show `flashcard_key_info.front` as the heading and all of `flashcard_key_info.back`, including its caution. **Pose detail:** show `summary` in the title block and `benefits` as its own section. **Flow player cue:** show the first cue. **Alt text:** set `media.altText = alt_text` when building `poses.json`.

**Per-body media:** `media` is the male body; `media.female` is the female body. If the female media record is absent, show the no-clip state for Female. Every viewer, thumbnail, and flash card resolves media from the selected body. Thumbnails and flash cards use only correct-form media.

**Validation:** build-time check (e.g. `zod`) for required fields, between 1 and 36 published finished poses, id uniqueness, field counts above, allowed categories, caution flags, and muscle groups, and keyframe times ascending within each clip. Require all eight added fields (`muscles_working`, `muscles_stretched`, `wrong_form_variants`, `text_only_mistakes`, `summary`, `benefits`, `flashcard_key_info`, `alt_text`); require `media.altText === alt_text`; require each wrong-form `source_mistake` and each text-only mistake to match an item in `common_mistakes`; require flash-card back content to contain 1–2 cue lines and exactly one caution line; require every `STARTER_DECK` id to exist. Exclude draft poses from routes, library, search, counts, and study queues. Omit `easier` / `harder` links to unpublished poses. If `media.animationStatus` is `"approved"` but the clip is missing, fail the build or treat the pose as no-clip; never play an unapproved clip.

### 14.1 Field mapping from `poses.md`

All 22 content fields are required for every published pose. Copy Wanda's wording verbatim; no derived substitutions are used.

| `poses.md` source | Stored field | Conversion | Display location |
|---|---|---|---|
| `id` | `id` | same string | Stable route and progress identifier. |
| `english_name` | `english_name` | same string | Library tiles, detail title, search. |
| `sanskrit_name` | `sanskrit_name` | same string | Library tiles and detail title. |
| `sanskrit_ascii` | `sanskrit_ascii` | same string | Search. |
| `category` | `category` | string → one-element array; split primary and secondary if present | Library filters; detail and flash-card chips. |
| `difficulty` | `difficulty` | same number 1–3 | Difficulty labels in §5.3 and §11.1. |
| `cues` | `cues` | same string array | Detail: Cues. Flow player: first cue. |
| `common_mistakes` | `common_mistakes` | same string array | Detail: Common mistakes; preserved for validation. |
| `modifications` | `modifications` | same string array | Detail: written Modifications, always shown; optional approved prop views link by index. |
| `contraindications` | `contraindications` | same string array | Detail: always-expanded Contraindications. |
| `easier` | `easier` | single id or id list → string array | Detail: Easier variations. |
| `harder` | `harder` | single id or id list → string array | Detail: Harder variations. |
| `keyframes` | `keyframes` | numbered entries → `durationSec`, `description`, `label`; pipeline adds `clip`, `time`, `stillUrl` | Detail: Keyframes; animation and reduced-motion stills. |
| `caution_flags` | `caution_flags` | tag list → string array; `none` → `[]` | Detail and flash-card caution badges; Caution flags section. |
| `muscles_working` | `muscles_working` | comma-separated list → muscle array; preserve `none (rest)` | Viewer: default red highlights and Working muscles tags. |
| `muscles_stretched` | `muscles_stretched` | comma-separated list → muscle array; preserve `none (no primary stretch)` and `none (rest)` | Viewer: Stretched muscles tags and highlights. |
| `wrong_form_variants` | `wrong_form_variants` | array of `label`, `source_mistake`, `animation`, `correction`; explicit none → `[]` | Viewer: Wrong form pills, warning and correction; detail: Common mistakes. |
| `text_only_mistakes` | `text_only_mistakes` | same string array; `none` → `[]` | Detail: Common mistakes → Text-only mistakes. No 3D view. |
| `summary` | `summary` | same string | Detail: title block. |
| `benefits` | `benefits` | same string array | Detail: Benefits. |
| `flashcard_key_info.front` | `flashcard_key_info.front` | same string | Flash-card back: answer heading. The front keeps the figure and "What's this pose?". |
| `flashcard_key_info.back` | `flashcard_key_info.back` | same string array, including the Caution line | Flash-card back: key cues and caution. |
| `alt_text` | `alt_text`, `media.altText` | copy verbatim to both | Accessible name/alt for every correct-form 3D view, still, and thumbnail. Wrong form prepends warning and correction (§10.5). |
| §1 Safety disclaimer | `SafetyContent.disclaimer` | copy all paragraphs verbatim | Safety acknowledgement, Settings, `/safety`. |
| §2 Caution flag vocabulary | `caution flag vocabulary` | copy flag → meaning | Caution badge text. |
| §4 Recommended starter set | `STARTER_DECK` | ordered list of ten ids | Default first study deck and onboarding order. |
| §4 Props for 3D views | `BodyMedia.props, BodyMedia.modifications[].props` | pipeline assigns props used in each clip | Viewer props and props caption. |

### 14.2 Content rules from `poses.md`
- Flows: Wanda defines a safe beginner-flow list, sequencing rules, and allowed transitions (`poses.md` §4–5); the flow player must follow those rules.
- Every movement and pose hold has continuous-breathing labels, so the keyframe label area must fit a breath label such as "(inhale)".
- Flash-card animation previews, if used, are shortened versions; extending holds must not override short-hold cautions.

---

## 15. SRS & progress data model

### 15.1 Storage
- **IndexedDB via `idb`** database `yoga-pose-trainer`, version 2 (version 2 adds `practiceLog` and preserves existing data; migrate existing days with reviews into practiced days):
  - store `cards`, key `poseId`
  - store `reviewLog`, key auto-increment `id`, index `reviewedAt`, index `poseId`
  - store `dailyStats`, key `date` (`YYYY-MM-DD`, local time)
  - store `practiceLog`, key `id`
  - store `meta`, key `key` (schema version, onboardedAt, streak cache, disclaimerVersion, disclaimerAcceptedAt)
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

export interface PracticeLogEntry {
  id: string;
  date: string;                  // local YYYY-MM-DD
  kind: "study" | "pose" | "flow";
  reviewLogId?: number;          // links a study entry to its rating for Undo
  endedForSafety?: boolean;      // never removes credit
}

export interface DailyStats {
  date: string;             // local YYYY-MM-DD
  reviews: number;
  newIntroduced: number;
  sessionsCompleted: number;
  practiced?: boolean;           // any practice that day; see §15.6
}

export interface Settings {
  newPerDay: number;        // default 5
  maxPerSession: number;    // default 40
  motion: "system" | "reduce" | "animate"; // default "system"
  show3dOnCards: boolean;   // default true
  body: "male" | "female";  // default "male"; older saved settings → "male"
  coachMarkSeen: boolean;
}

export interface ProgressExport {
  app: "yoga-pose-trainer";
  schemaVersion: 1;
  exportedAt: string;
  cards: SrsCard[];
  reviewLog: ReviewLogEntry[];
  practiceLog?: PracticeLogEntry[]; // optional when reading older exports
  dailyStats: DailyStats[];
  settings: Settings;
  meta: { onboardedAt?: string; disclaimerVersion?: number; disclaimerAcceptedAt?: string };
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
- **A day counts once** if the user did any practice on that local day: rating at least one flash card, logging a physical pose on Pose detail, or starting a flow (product v1.1).
- This includes **flows, short sessions, modified poses, rest poses**, and **a flow or session ended early for safety** (for example, because of pain or dizziness). There is no minimum duration or number of poses.
- **No extra credit** for more minutes, more poses, or additional sessions on the same day. Record each day's `practiced` value as a boolean.
- **Never penalize stopping because of pain.** Don't remove streak credit, SRS progress, or mastery, and don't show guilt-inducing messages. Do not ask the user to disclose a medical reason.
- Merely opening Home or browsing the library doesn't count. Viewing a pose doesn't count unless the user logs practice.
- Once a flow starts, record practice immediately so an early exit keeps the credit. Flows still don't change SRS scheduling.
- **Undo:** undoing a rating removes only the practice entry created by that rating. If the user logged other practice that day, the day remains practiced.
- **Current streak:** consecutive practiced days ending today, or ending yesterday if today has no practice yet (so the streak isn't shown as broken during the day).
- **Longest streak:** longest run of consecutive practiced days in `dailyStats`.
- Computed in the user's local time zone at render time.

### 15.7 Export / import
- Export file name `yoga-progress-YYYY-MM-DD.json`, contents `ProgressExport`.
- Import validates `app` and `schemaVersion`; rejects otherwise. Accept older exports without `practiceLog` and derive practiced days from their existing reviews and daily stats.
- **Replace:** overwrite all stores. **Merge:** per card keep the one with the later `lastReviewedAt`; union review logs de-duplicated by (`poseId`, `reviewedAt`); union `practiceLog` entries by `id`; recompute dailyStats from the merged logs, preserving every practiced day from either export; settings: keep local. Keep the local device's disclaimer acknowledgement only; an imported acknowledgement doesn't bypass the current device's safety gate.

---

## 16. Acceptance criteria

### Global
- [ ] Works on latest Chrome, Safari, Firefox, Edge; iOS Safari and Android Chrome.
- [ ] No login or account UI anywhere; no network calls except static assets.
- [ ] Progress persists across reloads and browser restarts on the same browser, using `idb`, and also when IndexedDB is unavailable (localStorage fallback).
- [ ] Every finished pose from `poses.md` (up to 36) is available as a flash card at launch; unfinished poses are not published.
- [ ] v1 navigation and Home show no Flows entries; Flow player is reserved for product v1.1.
- [ ] If the optional dark theme is included, it follows `prefers-color-scheme` and uses the dark tokens in §12.1.
- [ ] 3D assets are TalktoFit TTF1 clips on the TalktoFit male and female anatomical mannequins; no Mixamo assets, video, or motion capture.
- [ ] The full safety disclaimer is linked from the exact short safety note on every screen, both sides of flash cards, and every animation and still state.
- [ ] A first visit to Pose detail, Study, or a flow, including a direct deep link, shows the full `poses.md` §1 disclaimer verbatim, the medical-clearance note, and "I understand — continue" before showing practice content. The stored disclaimer version prevents repeats until the version changes.
- [ ] Thumbnails and flash cards show correct form only on every screen.
- [ ] No service worker or PWA manifest is installed in v1.
- [ ] Lighthouse accessibility ≥ 95 on Home, Library, Detail, Study.
- [ ] All text/background pairs meet WCAG AA (§12.1).
- [ ] Every interactive element reachable and operable by keyboard with visible focus.
- [ ] Layout usable at 320px width and at 200% zoom.
- [ ] 3D bundle is lazy-loaded; initial JS for Home ≤ 200 KB gzipped (excluding 3D).

### Home
- [ ] First visit shows the welcome card with "Start with 5 poses" and "Browse poses".
- [ ] "Start with 5 poses" opens a study session of up to 5 new poses from the starter set, in learning order, and dismisses the welcome card permanently. Home onboarding lists the same ten starter poses in the same order.
- [ ] Returning visit shows due count, streak, Learned/Mastered/Due tiles.
- [ ] Due count of 0 shows the caught-up variant.
- [ ] Short safety note links to the full disclaimer.

### Library
- [ ] Search matches `english_name`, `sanskrit_name` (with or without diacritics), and `sanskrit_ascii`.
- [ ] Difficulty filter and badges use 1 · Foundational, 2 · Beginner, 3 · Optional progression — learn the easier pose first.
- [ ] Filters are reflected in the URL and restored on back navigation.
- [ ] Grid shows 2/3/4/5 columns at the specified breakpoints.
- [ ] No-results state shows the query and a "Clear filters" action.
- [ ] Library shows the difficulty explanation: "All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance."

### Pose detail
- [ ] Viewer shows poster still while loading, then the 3D figure.
- [ ] Plays **enter** once, then seamlessly loops **hold** with continuous breathing; Cat–Cow loops its Cow/Cat alternation with no static hold; pause and speed work in all clips.
- [ ] Orbit by drag/touch, zoom by pinch/wheel within clamps; reset view restores the pose's default camera.
- [ ] Keyframe navigation jumps to keyframes; label shows "Step n of m". Playback bar has play/pause, scrubber, and frame counter.
- [ ] Speed 1× / 0.5× applies to playback.
- [ ] Title block shows `english_name`, `sanskrit_name`, `category`, `difficulty`, the difficulty explanation, and `summary`.
- [ ] Content sections render Wanda's fields in order: Cues, Common mistakes, Modifications, Contraindications, Easier variations, Harder variations, Keyframes, Caution flags, Benefits; empty sections are hidden.
- [ ] Caution badges appear directly below the viewer in every viewer state.
- [ ] Contraindications render in the caution card style and are always expanded.
- [ ] A pose without a safety-approved clip for the selected body shows the poster still and "Animation coming later. Showing a still image."; playback controls are hidden and no unapproved clip loads.
- [ ] Viewer shows a smooth light-gray mannequin on white with soft studio light and contact shadow; Male/Female toggle switches bodies.
- [ ] Working muscles glow red by default; hovering or keyboard-focusing any muscle tag highlights that muscle, with a visible text legend and a pattern or outline distinguishing stretched muscles.
- [ ] Viewer opens in correct form. Each approved wrong-form variant has a pill; every wrong-form state shows "Don't do this — wrong form" and the correction. Wrong-form alt text starts with "Don't do this — wrong form." followed by the correction and then the description.
- [ ] Text-only mistakes appear as text only.
- [ ] Approved block, strap, and other modeled props appear in the viewer; every modification remains available as written text.
- [ ] In dark mode the viewer panel, animations, and stills remain white.
- [ ] "Study this pose" opens `/study?pose=:id`.
- [ ] Reduced motion: still frames with step navigation, no auto-play.
- [ ] WebGL failure: still image + "3D view unavailable" caption; rest of page works.
- [ ] Viewer has the screen-reader label from §10.5.

### Study session
- [ ] Front shows the pose visual and "What's this pose?"; no names visible.
- [ ] Tap card, "Show answer", Space, or Enter flips to the back.
- [ ] Back shows `flashcard_key_info.front`, all `flashcard_key_info.back` lines including its caution, category and difficulty chips, the difficulty explanation, caution badges, the short safety note, and "See full pose".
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
- [ ] Shows current and longest streak, the current-week dots, and the streak explanation.
- [ ] Any practice counts once per day, including flash cards, flows, short sessions, modified or rest poses, and stopping early for safety. Additional practice on the same day adds no streak credit; stopping because of pain removes nothing.
- [ ] Shows Due, New, Learned, Mastered counts matching §15.5.
- [ ] Heatmap shows 12 weeks on mobile, 26 on desktop, with 5 levels and accessible summary.
- [ ] Per-pose mastery list sortable and filterable; row opens pose detail.
- [ ] Empty state before any practice.

### Flow player (product v1.1)
- [ ] Plays steps in order with transition and hold timers; countdown visible.
- [ ] Pause/resume, previous, next, exit work by touch and keyboard.
- [ ] Completion screen shown at the end.
- [ ] Reduced motion uses stills.
- [ ] Does not alter SRS scheduling.
- [ ] Starting a flow counts that day for the streak, even if the flow ends early for safety.

### Settings & data
- [ ] New-per-day and motion settings persist and take effect.
- [ ] Export downloads a valid `ProgressExport` JSON.
- [ ] Import validates, previews, and applies Replace or Merge per §15.7.
- [ ] Reset clears progress after confirmation.
- [ ] Full disclaimer and credits visible.
- [ ] Settings → Credits & licenses opens `/licenses`, which displays the complete TalktoFit MIT copyright and permission notice.

---

## 17. Open questions

None at present. Wanda's previous questions were resolved by her updated content and the v1.2 decisions.

---

## 18. Asset index

All files are in `/workspace/yoga-pose-trainer/design/`.

| File | Description |
|---|---|
| `ux.md` | This spec (ASCII wireframes inline in §5). |
| `poses.md` | Wanda's content and safety spec (not authored by design). |
| `wireframe-flashcard-front-mobile.svg/.png` | Flash card front, mobile |
| `wireframe-flashcard-back-mobile.svg/.png` | Flash card back, mobile |
| `wireframe-flashcard-front-desktop.svg/.png` | Flash card front, desktop |
| `wireframe-flashcard-back-desktop.svg/.png` | Flash card back, desktop |
| `wireframe-pose-detail-mobile.svg/.png` | Pose detail, mobile |
| `wireframe-pose-detail-desktop.svg/.png` | Pose detail, desktop |
| `wireframe-progress-mobile.svg/.png` | Progress, mobile |
| `wireframe-progress-desktop.svg/.png` | Progress, desktop |
| `style-board.png` | Palette, type, components, hi-fi flash card mock |
| `character-concept.svg/.png` | 3D character concept: light-gray male and female anatomical mannequins, muscle highlights, and props (free SVG illustration) |
| `src/` | Generator scripts for the wireframes, character concept, and style board. Run `python3 src/render-v12.py` to regenerate every visual; `src/pose-detail-v11.js` is an unused earlier version. |

