# Michelunch — PRD

Status: **Live (v0.9)** · updated 1 Dec 2026 · formerly *Lunch Picker*, renamed in v0.9
Live: https://humso.github.io/michelunch/ · Repo: github.com/humso/michelunch (public; renamed from lunch-picker in v0.9, the old address no longer works)
This PRD and the places research live in the repo under `docs/` (`2026-12-01-michelunch-prd.md`, `2026-12-01-places-research.md`). They were kept out of the repo earlier while they named the employer; that name has since been removed.
Showcase website: a one-page site featuring the app with real screens (a private Claude artifact, shared only by the owner): https://claude.ai/artifact/H6qGsfRs4L5cBpFHyZ1PSo

## 1. User, situation, problem
- **User:** one person (you) working in the City of London, usually at 33 Old Broad Street, sometimes at 10 or 25 Gresham Street.
- **Situation:** office days, 12:30–1pm, often while colleagues ask "where shall we go?". You decide standing up, on your phone.
- **Problem:** two things.
  1. *Decision fatigue:* "what should I eat today?" Supermarket, salad, pasta, Vietnamese, canteen. Rain changes the answer.
  2. *No memory:* you tried a chicken katsu curry place and it wasn't good. Nothing records that, or helps you find a better one.
- **Why not Google Maps:** Maps lists places. It doesn't pick one for you, remember your taste, or remember where you've been and how it went.

## 2. What makes it useful
1. **One confident pick in about 10 seconds**, plus two alternatives and the canteen, with a Share button to put it to colleagues straight away.
2. **A personal lunch log** with a yes/no rating. Good places earn stars; a "no" place is never suggested again.
3. **A lunch passport** with a stamp for every place you've tried, so exploring feels like progress.
4. **It knows the weather**: when it's raining, picks stay within 5 minutes' walk.

## 3. Screens and main journey
```
PICKS (home)                                GOING (after "Going here")
┌──────────────────────────────────┐        ┌──────────────────────────────────┐
│ [logo] michelunch     [▣ 5] [⚙] │        │ [logo] michelunch     [▣ 5] [⚙] │
│ [33 Old Broad][10 Gresham][25 …] │        │ Today's lunch                    │
│ Was <earlier place> good?        │ ←only  │ Vietnamese  HOP Vietnamese       │
│   [Yes, good] [No…]  Skip        │  if    │ [£11] [4 min walk]  address      │
│ (☁ Rain  ◎ 5 min)  ←only if rain │ unrated│ [Directions]  [Share]            │
│ Today's pick                     │        │ Back from lunch? How was it? (🍜)│
│ Salad  Urban Greens              │        │   [Yes, good] [No, never again]  │
│ [£11] [5 min walk]  address      │        │ → "You said: good. Change"       │
│ [Going here]                     │        │ → "+1 stamp! See your passport"  │
│ [Directions] [Share]             │        │ [Undo: pick somewhere else]      │
│ Or try: Alt 1 · Alt 2 · Canteen  │        │   (after rating: [Back to picks])│
│ [Another pick]                   │        └──────────────────────────────────┘
└──────────────────────────────────┘
▣ = stamp counter → PASSPORT page        ⚙ = PREFERENCES page
```
- **Picks:** choose office, see today's pick, tap an alternative to swap it in, or **Another pick**.
- **Going here** opens the Going screen for the chosen place. Reopening the app the same day returns there.
- **Undo** (before rating) cancels the choice. **Back to picks** (after rating) keeps it; the picks screen then shows a **"Today: <place> ✓ good · Open"** banner and hides Going here.
- The top card on the picks screen only asks about **earlier days** you didn't rate; Skip dismisses it.

## 4. Current product (v0.9)

### Pick logic (`pick.js`, covered by 18 Node tests)
- **Hard filters:** walk over **10 min** from the selected office · price over **£13** (the canteen is exempt) · avoided cuisines (none set) · "never again" places · places visited in the **last 5 working days** (the canteen is exempt).
- **Scoring (soft):** base 1 · liked cuisine (Japanese, Vietnamese) +2, phở-focused places only +0.5 · +0.5 per "yes" visit/star point, lost while **Under review** · +0.5 for places never visited.
- **Rain:** places ≤5 min and the canteen ×2, everything else ×0.3.
- **Daily pick:** seeded by date, office, rain and round, so it stays the same on reload. **Another pick** never repeats an earlier main pick that day. The canteen appears in the "Or try" row as a fallback (and can be the pick when it rains).
- **Tastes are hard-coded** (`TASTES` in `pick.js`): likes Japanese and Vietnamese, no avoided cuisines, no dietary needs.

### Rating, stars and "never again"
- Rate today's lunch on the Going screen, as soon as you're back; changeable until the end of the day. Earlier unrated days are asked on the picks screen.
- **Stars, earned only from your own yes/no taps:** ★ at 2 "yes" visits (Worth going back) · ★★ at 4 (Your regular) · ★★★ at 6 (The best in your area).
- **"Never again":** one "no" on an unstarred place bans it. On a starred place, the No button reads "No, not this time".
- **"Under review" rule:** the first "no" on a starred place marks it Under review (keeps its stars, loses its boost). A "yes" next visit clears it. A second "no" in a row removes one star; winning it back needs 2 more "yes". At zero stars, the next "no" bans it.
- **Undo never again** on the passport page, for a mis-tapped "no".
- After rating, a short message says what changed ("earned its first star", "is under review", "won't be suggested again").

### Lunch passport (own page)
- Opened from the **stamp counter** in the header (number = places tried) or from **"+1 stamp! See your passport"** after rating a new place.
- Four counters (places, cuisines, starred, never again; the canteen isn't counted) and every place grouped **Starred / Tried / Never again**, with cuisine, number of visits and last visit.
- **Stamps:** each place card shows your verdict as a tilted ink stamp with a symbol and a word: **★★★ Best · ★★ Regular · ★ Again · ✓ Good · ? Review · ✗ Never · • Tried · … Rate me**.
- **Empty state:** the sleepy bowl and "Your lunch passport collects every place you try. Tap Going here on a pick, then rate it, to get your first stamp."

### Offices
- **33 Old Broad St** (default), **10 Gresham St**, **25 Gresham St**, chosen with buttons at the top and remembered.
- Each place stores a walk time per office (Google Maps walking directions); the caps and rain rule use the selected office. The canteen is assumed to be in every office.

### Weather
- Open-Meteo forecast (free, no key) for the selected office: rain if any precipitation now, or ≥0.2 mm in the current or next hour. Checked on open (waits up to 1.5 s so the pick doesn't jump) and refreshed every 30 min.
- Shown only when raining, as a small chip: **cloud + "Rain" + "5 min"**. Information only: there is no toggle.

### Each place shows
Cuisine sticker, name, stars, **price** and **walk time** chips, address, typical dishes, **Directions** (Google Maps walking) and **Share** (phone share sheet, or copy to clipboard: "Lunch? HOP Vietnamese (Vietnamese, about £11), 4 min walk from 33 Old Broad St." plus the Maps link).

### Preferences page (gear button)
- **Style:** Toy (default) · Candy · Arcade · Bento · Player. Applies straight away, remembered.
- **App:** Add to home screen button (Android/Chrome), Safari tip (iPhone), or a note.
- **Your data:** Export backup (JSON) · **Hold to reset my data**: press and hold 5 s (touch, mouse, or Space/Enter); letting go cancels. Clears lunches, ratings, stars, passport and the log; keeps office and style.
- **About the places:** when the list was last checked; prices are estimates.

### Look and feel
- **Logo:** a smiling steamy bowl on tomato orange (`icons/icon.svg`), with a no-steam version for favicons (`icons/icon-small.svg`); lowercase **michelunch** wordmark.
- **Bowl mascot** (`faces.js`, original drawings): peeks over the rating cards and reacts. Happy while asking, heart eyes after "yes", sad after "no" and when nothing fits, sleepy on an empty passport. Wink and grumpy are drawn but unused.
- **Toy style:** chunky ink outlines, hard drop shadows, buttons that sink when pressed, cuisine stickers, rounded type (SF Rounded / M PLUS Rounded 1c). The other styles are theme files in `themes/`; Player is inspired by Yoto (tomato header band, squircles, chartreuse badges).

### Data
- `places.json`: **28 places + the canteen**, researched 1 Dec 2026, rated 4.0+ on Google (ratings used only to filter, not stored or shown). Within 10 min: **16** from Old Broad St, **20** from 10 Gresham St, **19** from 25 Gresham St. Katsu within the limits: Marugame and Wasabi (Old Broad), K10 and Donburi (Gresham).
- Most prices are **estimates** from Google's price bands; Marugame's £12.95 katsu deal is the only menu price. See `docs/2026-12-01-places-research.md`.
- Your log is stored only in the phone's browser (`localStorage`); the app records picks, Going here, ratings, shares and other taps in an event log for the trial.

### Tech
- Static site on GitHub Pages from `main` of `humso/michelunch`, no server, no account, no build step. Files: `index.html`, `style.css`, `app.js`, `pick.js` (pick rules), `faces.js` (mascot), `places.json`, `sw.js`, `manifest.webmanifest`, `icons/`, `themes/`, `tests/`, `docs/`.
- Saved data uses the storage keys `lunch-picker:v1` (your log) and `lunch-picker:demo` (sample data); they kept their original names so data survived the rename.
- Installable web app (manifest, icons) and **offline**: the service worker fetches fresh files when online (3 s timeout) and falls back to the cached copy offline.
- **Content Security Policy:** only the app's own files, Google Fonts and Open-Meteo.
- `?demo=1` loads sample lunches kept separate from your real log (always shows the rain chip); `?theme=<name>` previews a style without saving it.

### Accessibility (WCAG 2.2 AA)
48 px+ tap targets, usable one-handed, visible focus, labelled controls, screen-reader announcements for pick changes and ratings, focus moved to the new heading on every screen change, yes/no/stars/stamps always shown with words or symbols as well as colour, light and dark mode, reduced motion respected (pick "pop", mascot bounce, stamp "thunk").

## 5. Approaches considered
| | Chosen? | Trade-off |
|---|---|---|
| **A. Curated list + static page** | ✅ | Real £ prices so the £13 cap works. Free and simple. Goes stale and needs a re-check every few months. |
| *List quality:* public rating as a filter only | ✅ | Keeps poor places out and nothing shown goes stale. |
| B. Live Google Places API | ✗ | Always current, but price only as £/££/£££. Needs a billed API key and a server. Google's terms limit storing their data. |
| Manual rain toggle | ✗ (replaced in v0.3) | The user shouldn't have to tick it; the forecast does it, shown as information only. |
| Rain-adjusted picks shown as a sentence | ✗ (replaced in v0.4) | Too much text; now a cloud + "5 min" chip. |
| Visual directions: Guide (restaurant-guide editorial), Console (games-console flat) | ✗ | Explored side by side; you preferred the original Toy style and added Toy variations plus Player. |

## 6. Not built yet (later, maybe)
- **Preferences for tastes** (liked/avoided cuisines, dietary needs, editable £ and walk caps). Currently hard-coded.
- **Surprise me** (about 1 day in 5, a cuisine you haven't tried).
- **Optional note** on a rating, and **dish memory** ("Last time: chicken katsu curry, good").
- **Import** a backup (Export exists).
- **Grow the list** to 30–40 places and re-check prices in person.
- Ideas raised but not chosen: mood chips (Quick, Cheap, Healthy, Treat), Friday treat cap, late-lunch awareness, group vote link, "something's wrong" report button, Katsu quest, using the wink and grumpy faces.

**Name risk:** "Michelunch" is a deliberate play on the Michelin Guide. Michelin is a famous, actively protected trademark and the app pairs the name with a guide and stars, so a public product under this name could draw a trademark objection. Fine for a personal hack-day app; reconsider before promoting it widely. Alternatives considered: Lunch Passport (recommended), The Lunch Guide, Lunch Stars, Bowl, Lunchbook.

**Anti-goals (failure even if it "works"):** it takes longer than just asking a colleague · it nags · it suggests a "never again" place or one over your limits.

## 7. Assumptions we can't prove yet
1. The list holds enough good options under £13 within 10 minutes. Found: 16–20 per office (incl. canteen) and **2 katsu places per office**, not the 3 hoped for. Tsuru (Bishopsgate) has closed.
2. Researched prices and walk times are accurate to within about £2 and 2 minutes at launch. Most prices are estimates; they will drift.
3. Listed places are open weekday lunchtimes. The app doesn't check opening hours.
4. The canteen costs about £12–£15 and every office has one.
5. Storing data in the browser is enough. Clearing browser data or tapping Reset loses the log unless you exported it.
6. A yes/no rating (with stars) is enough to improve picks over time.
7. Public ratings (4.0+ on Google) predict what *you* will like well enough to filter the list.
8. The Open-Meteo forecast for the office is good enough to stand in for looking out of the window.
9. You're in the office often enough for the log to build up.

## 8. How we'll test success (2–4 week personal trial)
The app records picks, "Going here" taps, ratings and shares, so most of this can be counted from the export.
- **Used on most office days** you're in.
- **You follow the pick or an alternative ≥50% of the time.**
- **Zero repeat visits to a "no" place.**
- **≥5 new places tried in 4 weeks** (5 stamps), including a katsu you'd rate "yes".
- **Decision feels faster:** your own judgement, checked at the end of week 2.
- **Data spot-check:** 5 random places, price and walk time still roughly right.

## 9. Release history (1 Dec 2026)
| Version | What changed |
|---|---|
| v0.1 | Places list for three offices · office selector · daily pick + 2 alternatives + Another pick · rain toggle · Going here log · yes/no rating ("no" = never again) · Export · GitHub Pages |
| v0.2 | Stars + Under review · passport line · Share · add to home screen + offline |
| v0.3 | Going screen (rate when back, Undo) · automatic rain from Open-Meteo · safer offline caching (fresh files when online) |
| v0.4 | Toy restyle (outlines, sinking buttons, stickers, stat chips) · rain chip · Content Security Policy · Back to picks + Today banner · passport page with Starred / Tried / Never again and Undo never again · cleaner header |
| v0.5 | Style picker: Toy, Candy, Arcade, Bento, Player |
| v0.6 | Steamy bowl logo (then simplified for small sizes) · bowl mascot with expressions |
| v0.7 | Preferences page behind a gear · Hold to reset my data (5 s) |
| v0.8 | Passport on its own page, opened from a header stamp counter · "+1 stamp! See your passport" after rating · passport empty state · verdict stamps on each place |
| v0.9 | Renamed **Michelunch** (wordmark, page title, home-screen name, manifest, backup file name) · repo renamed to `humso/michelunch`, so the app moved to **humso.github.io/michelunch** (the old `/lunch-picker/` address now returns 404; GitHub forwards the old repo link) · saved lunches carry over because storage is per site (`humso.github.io`) and the storage keys are unchanged · a home-screen shortcut saved from the old address must be re-added · showcase website published · docs moved into the repo |

## 10. Left to the builder
File layout, scoring weights, wording of the screens, visual details within the accessibility rules.
