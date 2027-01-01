# Rainfaller — working notes

**How much rain has fallen nearby, so far today?** A sister to
Hindcaster (`JohnBaish/hindcaster`, yesterday's weather), Clockmaker and
Backtimer (`JohnBaish/clockwheel`) and the other baish.net tools. Proposed
address `rainfaller.baish.net`. The repo is public.

Read these first, in this order:

1. `SPEC.md`: what Rainfaller does (a draft being agreed with John; the
   numbered questions are at the end).
2. `HOUSE-STYLE.md`: the shared look and ways of working. Copied from
   `JohnBaish/clockwheel` at commit `f8c4aff` (November 17th 2026; `HOUSE-STYLE.md`
   and the fresh-look skill re-copied at `372c03c` the same day), with
   `SEO-HANDOVER.md` and `.claude/skills/fresh-look/`. Clockwheel holds the
   master copies; re-copy them if they change, and note it here.
3. `design/quicker-rain-2026-11-17.md`: the first tests of the Environment
   Agency's live rain API.
4. Hindcaster's notes on rain gauges
   (`design/handover-2026-10-18-rain-gauges.md` in `JohnBaish/hindcaster`):
   the gauge list, its checks and John's decisions on names. Rainfaller reuses
   all of it.

Key points from the house style, repeated because they matter most:

- John is not a developer. Explain plainly and briefly, say what he needs to
  do, and use British spelling. He decides wording.
- Agree before building anything significant. Show mock-ups of pages, images
  and icons before wiring them in.
- Build on a branch and merge to `main` only when John says so.
- Check in a real browser at 1200px, at 390px with touch and at 844×390 with
  touch, and say what couldn't be checked.
- Add a dated entry below for every change.
- **Project tracker:** when something significant changes (a stage finished,
  a decision made, something goes live or is parked), update this project's
  file and its line in `INDEX.md` in `JohnBaish/baish.net-directory`,
  following that repo's README, straight to its `main` (John's standing
  permission, even when this session was given its own branch). Before
  committing there, run `node site/check-tracker.mjs` in that repo and fix
  anything it lists.

Rainfaller-specific points:

- **No server for the readings.** The visitor's browser asks the Environment
  Agency directly (SPEC §6). The page must cope with a slow or failed request
  for any one gauge.
- **"Less than", never "under"; "more than", never "over"** for amounts.
  Times in UK clock time, written "9.30am".
- **Nothing private in this repo:** it's public.

## Log

### January 1st 2027: showing that a refresh is under way; live (merged to `main`, at John's word; Claude Code)

**John** wasn't sure it was clear that Refresh was working, then asked for a total and a tiny list at the top too. **What:** in
the comparison, the button says "Refreshing…" with a turning arrow (`RefreshIcon.tsx`; still if the device asks for less
motion), each gauge's figures are dimmed until it's dealt with, and the line above counts ("Getting the latest readings… 7 of 16
gauges so far."). At the top, the same button, and `Progress.tsx`: "3 of 8 gauges so far" with the gauges' names, ticked or
crossed as they're dealt with, where the summary goes until it's ready (on opening too, but not for the comparison's
Refresh, so the page doesn't jump). In a bad spell the count can sit near 0 for 20 seconds, then finish at once: requests
reach the time limit together. **Verified:** checks 32, lint, build; the built page at 1200px, 390px and 844×390 with touch,
real answers (some replayed at a steady pace): no errors, no sideways scroll. Not checked by Claude: a real phone.

### January 1st 2027: Refresh in the comparison (straight to `main`, at John's word; Claude Code)

**John** asked for a Refresh for the comparison (his phone showed "No readings" for five of BS1's eight gauges). **What:** a
Refresh button beside Copy/Share chart, asking both places again, with "Readings to … Checked at …" above it. Unlike the
page's own Refresh, what's shown stays until each new answer arrives (`startAsking()` and `answered()` in
`src/lib/nearby.ts`), so the page doesn't jump on a phone and a refused gauge keeps the readings it had; after midnight it
starts from nothing. New wording, a draft for John: "Some gauges couldn't be reached just now, so their earlier readings are
still shown." **Also fixed:** pressing Compare again with the same postcode left the section stuck on "Getting the
readings…"; it now refreshes. The top Refresh is unchanged. **Verified:** checks 32 (one new), lint, build; the built page
with real EA readings for RG4 and BS1 during a bad spell, and with requests refused on purpose, at 1200px, 390px (dark) and
844×390 with touch: readings kept, missing gauges filled in, no errors, no sideways scroll. Not checked: a real phone.

### December 2nd 2026: a refused gauge is asked again; live (straight to `main`, at John's word; Claude Code)

**John:** HP14 showed "Couldn't get this gauge's readings" for seven of eight gauges. **Found:** the Environment Agency
is turning requests away in spells ("503 Service Temporarily Unavailable", in half a second), about one in five between
spells and nearly all during one, whatever the size of the request and however they're spaced (12 at once did better
than 12 two seconds apart, so it isn't a limit on one address). It also stores a refusal and hands it out again for
some seconds, and a refusal carries no CORS header, so a browser sees a network failure. **Fix:** `withRetries()` in
`src/lib/load.ts`: a refused gauge (a 5xx, 429 or network failure, not a 404) is asked again after 1, 2, 4 and 6 seconds
(five tries) within the existing 20 seconds (30 by station), each try with a different `_limit` (2000, 2001…) so it
isn't handed the stored refusal; the start time is unchanged. **Verified:** checks 31 (four new: which failures, three
refusals then an answer, giving up after five, not past the time allowed), lint, build; the built page against the real
EA for HP14 during a bad spell: every gauge refused at first, six got through on the fifth try, two still missing (refused
on every try), where before about 11 of 12 would have failed; every try's first two refused on purpose: the rest came
through; every try refused: "Couldn't reach the Environment Agency" after 14 seconds as before; 390px and 844×390 with
touch, no sideways scroll, no errors. Not checked: a real phone. Checked live (the new code is being served); this session's branch deleted with the "Delete merged branches" job (trial run 46912471672, then 46912560600); only `main` left.

### November 27th 2026: a Home Screen icon, short name and manifest; live (`main`; Claude Code)

A Home Screen icon (`public/apple-touch-icon.png`, drawn from the favicon, John's choice, made in clockwheel's `design/home-icons/`), the short name and a web app manifest (start "/"), so "Add to Home Screen" on an iPhone offers the short name and opens the front page (house style §7; tried first on Trainchecker). Checks and build clean. Not checked: a real iPhone.

### 2026-11-17 — spec moved here from Hindcaster; house-style files copied (notes only, straight to `main`)

John made this repo (public) and answered the first draft's questions: the name and tagline agreed;
refresh only when Refresh is pressed; no "Use my location"; last hour only; the summary and footer
wording agreed. He asked for a way to bring Hindcaster's monthly gauge check across, and for "by this
time yesterday" or, better, the fortnight's average by this time. **What:** `SPEC.md` (the draft moved
from Hindcaster's `design/rainfaller-spec-draft-2026-11-17.md`, with his answers and new sections 4 and
7), this file, `design/quicker-rain-2026-11-17.md`, and `HOUSE-STYLE.md`, `SEO-HANDOVER.md` and the
fresh-look skill from clockwheel `f8c4aff`. **Tested for section 4:** one gauge (E7050) asked for 15
days: 1,377 readings, 13 KB compressed, usually under a second (one request took 22 seconds); 95 of 96
readings on two of the 14 days. No code yet.

### 2026-11-17 — John's answers; PLAN.md (notes only, straight to `main`)

John chose option A for the gauge list (Hindcaster publishes a public file), agreed the fortnight's
average with its wording and the 10-of-14-days rule, and asked for "by this time yesterday" too
("By 2.45pm yesterday: 0.4 mm", Claude's wording in the agreed pattern). Recorded in `SPEC.md`; no
questions left open. `PLAN.md` written: stage 1 mock-ups, 2 Hindcaster's file, 3 the page, 4 favicon and
preview picture, 5 launch. No code yet.

### 2026-11-17 — stage 1: mock-ups (branch `stage-1-mockups`)

**What:** `design/mock/` (a static page, `mock.template.html`, filled in by `make-mock.py` with figures worked
out from real Environment Agency readings fetched at 9.47am today; Hindcaster's `organic.css` and `global.css`
copied beside it). RG4's eight nearest reporting gauges from Hindcaster's own list: a wet morning, 8.2 to
13.7 mm by 9.15am against fortnight averages of 0.4 to 0.7 mm. Pictures in `design/previews/mock-*.png`: the
place and the chooser at 1200px, 390px and 844×390 with touch, light and dark, and `?state=edge` (labelled
illustration: a late gauge, a failed gauge, a gauge without enough days). Drafts for John: the chooser's
paragraph, "Not available" for a late gauge's last hour, the failed-gauge sentence.

**Found:** each gauge's 15 days by its station address took 1 to 15 seconds here; by its measure address
(SPEC §4's test) it was usually under a second, so the page should use the measure address (Hindcaster's file
can carry it).

**Verified:** no page errors, no sideways scroll at any size, all four brand fonts loaded. Fonts were loaded by
path at render time (they come with the app's build later). Not merged.

### 2026-11-17 — mock-ups: John's wording (branch `stage-1-mockups`)

**John:** the summary reworded ("There was rain in the last hour at four of the eight gauges, the highest of them, at
Yattendon, recording 0.4 mm." / "The range of rainfall recorded so far today is 8.2 to 13.7 mm. All eight gauges had
recorded more than the fortnight's average by this time."), the strip "RG4 · EIGHT GAUGES NEAREST TO CAVERSHAM", the
chooser's heading "Rainfall nearby" and its paragraph reworded; drafts 2 to 4 agreed. Done in the mock and `SPEC.md`,
with drafts for one gauge, ties, no rain and gauges without an average (the edge illustration shows a tie). Dark mode
checked against HOUSE-STYLE §2: page `#24211e`, cards `#37332e` with the shadow, as agreed on November 14th. Pictures
re-rendered: no errors, no sideways scroll, fonts loaded.

### 2026-11-17 — mock-ups: footer and colour by state (branch `stage-1-mockups`)

**John:** yes to the footer naming the light or dark choice, and yes to colour by state. **What:** the footer
now reads "…stores your recent places and your choice of light or dark mode. To get the readings…"; in dark
mode each gauge (table row or card) is edged blue (`#6a98c6`) when today is wetter than its fortnight's average
by this time, sand (`#d8b46e`) when drier, none otherwise (Hindcaster's year-ago colours). The edge illustration
now also shows a drier gauge. SPEC updated. Pictures re-rendered (edge pictures in dark added): no errors, no
sideways scroll.

### 2026-11-17 — house style re-copied (notes only, straight to `main`)

From clockwheel `ba9c802`, at John's request: the new §17, "Sharing a picture" (every Share button sends a sentence, a
link to the same place sent separately, and a title; each sentence agreed with John as part of the design; dates rather
than "today"; a full postcode cut to its first half), and a line in §16 step 9 pointing to it. No other change; no code.

### 2026-11-17 — stage 2 done: Hindcaster publishes the gauge files (notes only, straight to `main`)

At John's word, straight to Hindcaster's `main` (its commit `28ce64c`): `https://hindcaster.baish.net/rainfaller/gauges.json`
(the gauges Hindcaster offers less those held back that day: `id`, `live`, `m` the 15-minute series, `name`, `line`, `e`, `n`
in British National Grid metres; plus `made` and `credits`) and `/rainfaller/outcodes.json` (`[easting, northing, place]` per
postcode district). Remade with every Hindcaster update. Checked live: both 200, `access-control-allow-origin: *`,
`cache-control: public, max-age=300`. Ask the EA by `m` (`/id/measures/<m>/readings?since=…`); if a gauge has no `m`, by
station (`/id/stations/<live>/readings`). The mock-ups (stage 1) are on branch `stage-1-mockups`, agreed apart from
building them.

### 2026-11-17 — stage 3: the page built (branch `stage-3-page`, not merged)

**What:** Vite + React + TypeScript (Hindcaster's versions and settings). The chooser (postcode, recent places) and a
place's view (`#RG4`): the eight nearest reporting gauges, each asked for its readings by the browser (by measure, else by
station), figures in `src/lib/rain.ts`, the summary in `src/lib/summary.ts`, Refresh, colour by state in dark mode, "About
these figures" (drafts), footer. The gauge list and postcode districts come from Hindcaster's public files, with copies in
`public/data/` if Hindcaster can't be reached. `npm run check` (`scripts/check.ts`, 13 checks of the rules). Two gauges in a
summary say "both". **Not yet:** a monthly job to refresh `public/data/`; favicon and preview picture (stage 4).
**Verified:** tsc, lint, checks, build; in Chromium with the real EA readings for RG4 at 1200px, 390px and 844×390 with touch,
light and dark: no errors (bar Vercel's statistics script, local only), no sideways scroll, boxes 16px on a phone; Refresh,
recent places, reopening on the last place and a Welsh postcode refused all work.

### 2026-11-17 — "About these figures": John's wording (branch `stage-3-page`)

**John:** "‘The last hour’ is defined as the aggregate of the four latest 15-minute readings." and "The gauges are the ones
offered by the companion baish.net website Hindcaster: …". Otherwise agreed; on to stage 4. Build clean.

### 2026-11-17 — stage 4: favicon A chosen and wired in; link-preview picture drafted (branch `stage-3-page`)

**John chose A** (an ink raindrop with a terracotta shine, on the cream disc with the terracotta ring). It is
`public/favicon.svg`, linked from `index.html`. Options and their tab-row picture in `design/favicon-options*`.
**Link-preview picture drafted** (`design/og-rainfaller.html`, from Hindcaster's template; rendered to
`design/previews/og-rainfaller.png`, 1200×630, both fonts confirmed loaded): the drop large on the pale disc, "Rainfaller"
and the agreed tagline "How much rain has fallen near you today, gauge by gauge." Waiting for John before it goes into
`public/` with the `og:` and `twitter:` tags.

### 2026-11-17 — new tagline; link-preview picture and tags in (branch `stage-3-page`)

**John:** the tagline is now "How much rain has fallen nearby, so far today?" (replacing "How much rain has fallen near you
today, gauge by gauge."), everywhere. `public/og-rainfaller.png` (from `design/og-rainfaller.html`); `index.html` has the
canonical address, `og:` and `twitter:` tags (description = the tagline) and a search description starting with it (draft,
under Google's usual 155 characters). SPEC, PLAN and this file's heading updated.

### 2026-11-17 — merged to `main`; baish.net mock-ups with Rainfaller (notes only)

**John** agreed the search title and description; stages 3 and 4 merged to `main` (fast-forward; checks 13 of 13, build
clean). Then, at his request, mock-ups of the baish.net page with Rainfaller as a fourth site in "The sky and weather"
(after Hindcaster), made by adding the row in the browser to clockwheel's built `landing.html` (nothing changed there):
`design/previews/hub/` — A as it is (left panel one row taller), B all three panels the same height with rows spread out,
C the left panel's four rows made more compact and the panels the same height; plus 900px and 390px (A; the small icons,
as now). Hub picture `rainfaller.webp` cropped from the link-preview picture as the others are. No errors, no sideways
scroll. Waiting for John.

### 2026-11-17 — baish.net layout: option C chosen (notes only)

**John:** option C (the left panel's four rows a little more compact, all three panels the same height). To be built in
clockwheel's `landing.html` when Rainfaller goes on the hub, after the site is live at rainfaller.baish.net. The fresh look
to be run in a new thread. Waiting for John to say the domain is live.

### 2026-11-17 — live; on baish.net; robots.txt and sitemap (straight to `main`, at John's word)

Live at rainfaller.baish.net (checked: the page, favicon, link-preview picture and the fallback gauge list all 200; RG4
in Chromium at 1200px, 390px and 844×390 with touch, light and dark, no errors, no sideways scroll). Added to baish.net
in layout C (clockwheel's `landing.html`, merged there at John's word). `public/robots.txt` (allow all, with the sitemap)
and `public/sitemap.xml` (the main address), as Hindcaster's. Next for John: Search Console, submit the sitemap and request
indexing; then a fresh look in a new thread.

### 2026-11-17 — compare two places: mock-ups (design only, straight to `main`)

**John** asked, while the fresh look runs, for a simple way to compare two postcode areas at the bottom of the page: charts of
the nearest gauges' rain so far today and in the last hour, with Copy or Share as in HOUSE-STYLE §17. Mock-ups made from real
readings for RG4 and PE38 (fetched at about 11.15am), by adding the section in the browser to the live page (nothing in the app
changed): `design/previews/compare/` (empty and filled, 1200px and 390px with touch, light and dark), with the script and the
readings in `design/compare-mock/`. Two place colours checked with the dataviz validator: light `#c67139` and `#4a78b5`, dark
`#d07a45` and `#5b93d8`, all checks passed (including colour-blind separation). No errors, no sideways scroll. Waiting for John.

**Also asked:** how to make the monthly refresh of `public/data/` happen. No workflow exists yet (`src/lib/load.ts`'s comment
names `.github/workflows/copy-gauges.yml`, which hasn't been made). Options put to John.
### 2026-11-17 — fresh look, and the agreed fixes (live)

Fresh look of the live site at `8d9119e` (report sent as a PDF, nothing changed during the review). Figures
checked by hand against the Environment Agency's raw readings for six gauges: all matched. John's decisions,
all built and merged the same day at his word ("make them live in your own time"):
- **2.1** readings could lag up to 30 minutes (the EA's shared cache, copies up to 11 minutes old) and Refresh
  got the same copy. *Option b:* `askSince(now, askSeconds(now, refresh))` adds a few seconds to the start
  time, changing every 15 minutes on opening and every second on Refresh (always under 15 minutes, so no
  reading is lost). Fresh answers take 2 to 13 seconds (tested, 36 gauges), cached under a second.
- **2.2** summary counts didn't match the eight listed. *Option b:* always out of all listed, plus "One
  gauge's readings are late or missing." (failed and late gauges now passed to `summary()`).
- **2.3** odd sentences ("one of the one gauges", "All two gauges", "3.0 to 3.0 mm", ties). Claude's wording.
- **2.4** a stopped gauge said "No readings since midnight yet." Now "Latest reading 6pm yesterday".
- **2.5** just after midnight: yesterday's total per gauge and in the summary (`yesterdayWhole`,
  `yesterdayEnd`, `yesterdayComplete` in `rain.ts`).
- **2.6** dry day: no average sentence. **2.7** no bar at 0.0 mm. **2.8** full stop after the credits.
- **3.1** every gauge failed: top line "Couldn't reach the Environment Agency. Press Refresh to try again."
- **3.2** give up after 15 seconds, agreed; **made 20** because fresh answers (2.1) take up to 13 seconds.
  Flagged to John. **3.3** Hindcaster hanging (10-second wait): left.
- **4.1** × on recent places 44px wide. **4.2** one wording for Welsh postcodes (place view's order).
- **4.3** *option a:* "The nearest gauges are some way off, so may not reflect the rain here." when the
  nearest gauge is more than 20 miles away.
- **5.1** *option a:* dark-mode-only key after the line above the list.
- **6.1** Hindcaster's footer links to Rainfaller (in `JohnBaish/hindcaster`); tracker idea to look at more
  prominent cross-promotion. **6.2** out-of-date notes in `index.html` and `load.ts` fixed.
- 7.1–7.10 (figures, midnight, quiet gauges, postcodes, recent places, Back, layout, lists, text, search):
  left alone, fine.

**Verified:** checks 19 of 19 (new ones for each rule above), lint, build; against `vite preview` with real EA
readings for RG4, TR21 and NE66 at 1200px, 390px and 844×390 with touch, light and dark, and forced states (a
failed, stopped and slow gauge, EA down, a dry day, just after midnight): wording as above, no sideways scroll,
no page errors (only Vercel's local statistics 404). Not checked: a real iPhone, a real midnight.

### 2026-11-17 — the "Delete merged branches" job added (straight to `main`, at John's word)

Found in the fresh look: this repo had no `.github/workflows/tidy-branches.yml`, which every baish.net repo has so a cloud
session can delete merged branches (HOUSE-STYLE §10). Copied unchanged from clockwheel (`372c03c`). At John's request the
house style now lists it among the files every new tool copies in its first thread (§1, §16), and the fresh look checks for
it; `HOUSE-STYLE.md` and the fresh-look `SKILL.md` re-copied. Run workflow only, nothing scheduled. Then run, trial first (run 44086955432: three merged branches, nothing unmerged) and for real (run 44087036335):
`claude/vibrant-lovelace-2gxszt`, `stage-1-mockups` and `stage-3-page` deleted; only `main` left (checked with
`git ls-remote --heads origin`).

### 2026-11-17 — the monthly copy of the gauge list; John's answers on comparing (straight to `main`, at John's word)

**Monthly job (John: go ahead):** `.github/workflows/copy-gauges.yml` ("Copy gauge list"): on the 3rd of each month at
06:23 UTC, and by "Run workflow", it fetches Hindcaster's `gauges.json` and `outcodes.json`, checks them (at least 500 gauges,
each with an id, live id, name and position; at least 2,000 postcode districts), copies them into `public/data/` and commits to
`main` only if they changed (they carry the time they were made, so in practice every month, which also keeps GitHub from
switching the schedule off after 60 quiet days). A file that fails to download or check changes nothing. **For John:** save the
file once on github.com under his own account, as with Hindcaster, so GitHub runs the schedule. **Trial run** by hand (run 44087361052): green, both files fetched and passed the checks
(827 gauges, 2,210 postcode districts), "No change" as `public/data/` already held today's copy.

**Comparing two places, John's answers:** (1) one chart, rain so far today, with the last hour as a number by each bar;
(2) the summary sentences as drafted; (3) the share sentence as drafted ("Rain so far on Tuesday November 17th at the eight
gauges nearest RG4 and PE38, from Rainfaller."); (4) a link opening both places (`#RG4/PE38`) that adds neither to recent
places (opening a link to one place may still add it); (5) the comparison place isn't remembered. To build on a branch after
the fresh look's fixes.

### 2026-11-17 — compare two places, built (branch `compare-places`, not merged)

**What:** "Compare with another place" at the foot of a place's page (`src/components/Compare.tsx`), as agreed: a postcode
box; the summary (`compareSummary()` in `src/lib/compare.ts`, the wetter place first; "the seven gauges nearest PE38 with
readings" when one has none; drafts for a place with no readings); one chart of rain so far today, each place's eight gauges
on the same scale (`chartScale()`), the last hour as a number by each bar, a late gauge's bar grey; Copy chart / Share chart
(`src/lib/shareImage.ts`, `ShareButton.tsx` from Hindcaster), a picture in the light colours (wide on a computer, tall on a
phone), with the agreed sentence, the link `#RG4/PE38` and the title "Rainfaller: Rain so far today". The address holds the
second place; opening such a link adds neither place to recent places (`fromLink`); the second place isn't stored. Refresh
re-asks both places. The shown-gauge rules moved to `src/lib/nearby.ts`, shared with the place's own list. Drafts for John:
the intro line, "That's RG4, the place already shown. Try another postcode.", the grey-bar note.
**Verified:** checks 23 of 23 (new: summary, scale, date, sentence), lint clean, build; against `vite preview` with real EA
readings, RG4 and PE38 at 1200px, 390px and 844×390 with touch, light and dark: no sideways scroll, no page errors, box 16px
on touch, buttons 44px; the copied picture read back from the clipboard, and the phone picture saved (1440×2565); same,
mistyped and Welsh postcodes give their messages; Clear removes the chart and the second place from the address. Not
checked: a real phone's share sheet.

**Merged to `main` (2026-11-17)** at John's word, with one change: the intro line now reads "…another postcode alongside these
eight, in a chart you can copy or share." The other drafts agreed as they were.

### 2026-11-17 — the comparison fills in gauge by gauge (branch `compare-faster`, not merged)

**John:** the second place took much longer to load. **Found** (timed on the live site): the chart waited for all 12 gauges
asked for the second place (eight plus four spares) and for the first place to finish, and the Environment Agency's answers
vary from under a second to 20 seconds, so one slow gauge held up the whole chart (one test: 21 seconds). **Fix:**
`fetchPlace()` in `Compare.tsx` passes each answer on as it arrives; the chart shows as soon as both places' gauges are known,
each bar appearing when its readings arrive ("…" until then), with "Getting the readings for PE38…" above; the summary and
Copy/Share wait until every listed gauge has answered (the button is greyed out until then). `CmpRow` gains `loading`.
**Verified:** checks 23, lint, build; with one Environment Agency answer held back 15 seconds on purpose, four PE38 bars
showed within half a second, the summary and button 15.8 seconds later; the full earlier test again at 1200px, 390px and
844×390 with touch, light and dark: all as before. Picture `design/previews/compare-built/filling-in.png`.

**Merged to `main` (2026-11-17)** at John's word; branch deleted with the "Delete merged branches" job.

### 2026-11-18 — how hard it rained: three mock-ups (design only, straight to `main`)

**John** asked whether Rainfaller says anything about the intensity of the rain (it doesn't, beyond the last hour's
total) and asked for mock-ups of the three ideas, to think about carefully. **What:** `design/intensity-mock/` (a patch to
a scratch copy of the app, nothing in the app changed) and pictures in `design/previews/intensity/` from real readings at
about 9.20pm, for BS48 (a wet day near Bristol) and RG4: (1) a word under the last hour (Slight/Moderate/Heavy/Very heavy,
bands as quoted by the USGS from the Met Office's Fact sheet 3, not yet checked against the sheet itself); (2) "Heaviest 15
minutes: 2.0 mm, to 7.45pm" under Today; (3) a strip of today's 15-minute readings, all gauges on one scale. **Found:** at
BS48 every gauge read "Moderate" (0.5 to 4 mm an hour is a wide band); 13 of 20 gauges sampled record in steps of 0.2 mm,
the rest in 0.01 or 0.1 mm. Checked at 1200px (light and dark), 390px and 844×390 with touch: no errors, no sideways
scroll. Waiting for John.

### 2026-11-18 — a small chart of each gauge's day, with Share charts (branch `claude/zealous-wozniak-i0f8kb`, not merged)

**John** chose option 3 of the mock-ups ("the graphs look great… good enough to share"), with a share button. **What:** under each
gauge's Today figures, the rain in each 15 minutes from midnight to midnight (`src/lib/strip.ts`, `src/components/RainStrip.tsx`):
all eight on one scale (the wettest 15 minutes among them, at least 1 mm), a solid line up to the gauge's latest reading and a faint
one for the rest of the day, grey bars for a late gauge, none at 0.0 mm; 92 or 100 slots on the days the clocks change; times under
it (on a phone only 6am, midday and 6pm, as the two "midnight"s ran into them); hovering over a bar with a mouse names its reading;
a screen reader hears the heaviest 15 minutes. **Share charts** (Copy charts on a computer) under the list: a picture in the light
colours (`stripImage()` in `src/lib/shareImage.ts`; on a phone each gauge's name and total above its chart, full width), with the
sentence "Rain in each 15 minutes on Wednesday November 18th at the eight gauges nearest BS48, from Rainfaller.", the link `#BS48`
and the title "Rainfaller: Rain today" (all drafts for John), file `rainfaller-BS48-2026-11-18.png`. "About these figures" gains a
draft sentence on the chart. **Verified:** checks 27 of 27 (new: slots, the midnight reading, ties, clock changes, scale, sentence),
lint, build; against `vite preview` with real readings for BS48 and RG4 at 1200px (light and dark), 390px with touch (light and dark)
and 844×390 with touch: eight charts, no sideways scroll, no page errors (only Vercel's local statistics 404), button 44px on touch;
the copied picture read back from the clipboard, and the phone picture saved (1440×2359). Not checked: a real phone's share sheet.

**Merged to `main` (2026-11-18)** at John's word ("All approved"), with the drafted wording as it was (the share sentence, the
title "Rainfaller: Rain today" and the sentence in "About these figures"); checks 27 of 27, lint and build clean first. Checked live (the new code is being served); branch deleted with
the "Delete merged branches" job (trial run, then the real run); tracker updated.

### 2026-11-19 — the colour key reworded (straight to `main`, at John's word)

**John:** the dark-mode key above the list now reads "A blue edge means wetter than the fortnight's average by this time; a
sandy-coloured edge means it's drier." (was "…; sand, drier."). `PlaceView.tsx` and `SPEC.md`. **Verified:** checks 27 of 27,
build; RG4 in dark mode at 1200px and 390px with touch: the new wording shows, no sideways scroll.
