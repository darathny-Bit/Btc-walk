# BTC Walk

Field Notes on your phone. Open it and type: notes, photos, clashes and actions all go into the day's one chat. When you're done, **Close Day** sends the day straight to BTC through btc-drop (actions go on their own as soon as you type them), and BTC files it into your Field Notes.

Actions and clashes go to BTC as you type them; the rest of the day (notes, clashes, ITP evidence, photos, weather) stays on the phone until you close the day. There's no server and no account: the app is static files, and your lines live in the phone's own storage.

## Install
Open **https://darathny-bit.github.io/Btc-walk/** on the phone, then:
- **iPhone:** in Safari, Share › **Add to Home Screen**. (Keep it on the Home Screen: Safari clears data for sites you haven't opened in a while, Home Screen apps keep it.)
- **Android:** in Chrome, ⋮ › **Install app** (or Add to Home screen › Install). Use it from the icon: it opens in its own window, and Back steps through the app.

Back (Android): closes a sheet, an edit or the day's search first, then goes from a day to the days; on the days it says "Press back again to leave". On iPhone (the Home Screen app), swipe from the left edge to the right for the same steps. Screens slide in and out, sheets rise and drag down to close, new lines animate in, and there's a short buzz on send and ship (Android). All of it switches off if the phone is set to reduce motion. The keyboard shrinks the app rather than pushing it up: the newest line stays just above the box.

It opens on a made-up demo job. Tap the square at the top right › **Connect to BTC** (the key and team password): your job comes by itself, then pick yourself.

## Writing a line
| You type | It's logged as |
|---|---|
| `pump plinth grouted` | a **note** |
| `plinth moved 25 mm ; shop drawing 25 mm shorter` (or `--`, `→`, `->`) | a **clash**: what changed, then what has to happen downstream |
| `chase the cable schedule @AK P1 fri` | an **action** for AK, priority 1, due Friday |
| `replace the isolator label` | an **action** for you (it starts with a doing word) |
| `flange gasket weeping @ITP-06` | tagged to that place, not where you are |
| `pump curves @Beca fri` or `chase @Beca for pump curves` | an **action** with a party: **↗ they owe us**, you chase it |
| `review comments from @Beca` or `Beca asked for the O&M manuals @Beca` | **↙ ours to do**, raised by Beca (also `@AK … @Beca`) |
| `walk the decanter @AK @SR` or `toolbox talk @all` | an **action** for both (or everyone): one card in BTC, each closes their own part |
| `at SBR 1` | moves you there (no line logged) |
| `bolts torqued @ITP-06 3.2` (with a photo) | **ITP** evidence for that line: BTC files its photos on ITP-06 line 3.2 by itself. After `@ITP-06` and a space the ITP's lines are offered |
| `ITP. grout done` or `@ITP grout done` | **ITP** evidence you'll put on its line on the PC (Build's Sort page) |
| `note.` `action.` `clash.` `ITP.` at the start | says what the line is (the word is dropped); `@clash` is the same as `clash.` (`flow.` and `@flow-on` still work) |

**Photos (2.5):** tap a photo on a line to see it full screen (swipe or tap the sides for the others, × to close); tapping the words still edits the line. Editing a line, tap a photo above the box to see it; **Take off** in the viewer removes it, with Undo.

Tap **LOG AS** to change the type before sending (note, clash, action, ITP). With ITP and no line, the last line you used is a one-tap chip. Tap a line to edit or delete it. The camera button takes a photo straight away; the photos button beside it picks several from the phone. Up to 10 photos go with the next line (each shrunk on the phone to about 200 KB): one description, several photos, for example 5 photos of `bolts torqued @ITP-06 3.2`. Take or pick more and they add on; × takes one off. Tap a line to edit it: its photos come back above the box to add to or take off.

Due dates: `today`, `tomorrow`/`tmrw`, `fri`/`by Friday`/`on Fri`, `next Friday`, `eow`, `next week`, `in 3 days`, `28-11` or `28/11`. Saturday and Sunday need the full name.

## Night shift (2.0)

The look and feel are in [DESIGN.md](DESIGN.md). What 2.0 adds:

- **Your week:** a greeting, the week's lines, photos and ITP lines, an orange banner when a day isn't shipped, a green "All clear" when everything is.
- **A day** opens with its name and totals; lines run down a timeline with a coloured dot per kind; a place heading starts each stretch after `at SBR 1`.
- **It remembers for you:** with the box empty, the next line on the ITP you used last, the people you tag most and `clash.` `action.` `ITP.` are one tap away.
- **Mistakes cost nothing:** Undo after a send (the words and photos come back) and after a delete (no "are you sure").
- **Evidence:** every ITP photo you've logged, by ITP and line, with a ring for how many lines have some; full screen to show the engineer (tap the sides for next and previous), Share to send a line's photos.
- **This week:** your week on the record (lines per day, photos, ITP lines evidenced, clashes caught early); Share as PDF prints it.
- **The ship moment:** a tick that draws itself and where everything goes.
- **Pull-down stretch** on every list; a light buzz on Android for send, photos and ship.
- **Free up space** (⋮): clear shipped lines older than a month; they're safe in BTC.

## Weather and site lines (2.1)

- **Weather** (⋮ › Weather) is off until someone reads and accepts [MET Norway's terms](https://api.met.no/doc/TermsOfService) on the phone. Then the forecast for the site (the project file's `site: { lat, lon }`, or this phone's location once) fills each hour 07:00–17:00 with an icon and temperature. It's a modelled forecast, credited to MET Norway (CC BY 4.0). MET Norway logs the phone's internet address and the site's location; nothing else about the job is sent.
- **Log what it's actually like:** just type it (`rainy`, `pissing down since lunch`, `8 deg and blowing a gale`, `southerly 20 knots`), or start with `weather.`. A line counts as weather when every word is about the weather, a small word, a time or a number with a unit (2.3); "checked the rain gauge" stays a note. Temperatures are always °C (`8 deg`, `8°`, `8 degrees`); knots turn into km/h. It wins for what it says (sky, temperature, wind) and the rest stays on the forecast. A logged sky holds until the forecast clearly moves on (wet: two dry, clearing hours in a row; dry: two hours of the forecast changing its mind) or someone logs again; logged rain the forecast missed makes the rest of that day lean wetter. Weather lines stay out of the day's list.
- **Small, and the day starts with a forecast (2.2, 2.3):** home shows the weather now, small, top right beside the greeting: the temperature big, sky and wind under it, a lime dot when someone logged it. The day shows one small box: "Forecast at 06:52 · …", the first forecast the phone got that day (kept as it was), and what's been logged; tap it for the hour by hour. The ship file's `weather[day].start` carries that first forecast (`at`, `sum`, `sky`).
- **Site lines:** `delay. waiting on the crane 2h` (time lost), `instruction. hold the pour @SR` (who gave it), `crew. civils 6, sparkies 4` (who's on site), `visitor. council inspector`.
- **Amended:** a line changed after it was shipped keeps what it said before (`was`, `amendedAt`), and BTC prints both.
- **Ship file:** `weather: { "<day>": { source, at, loc, hours: { "<h>": { t, ws, wd, cloud, mm, sym } } } }` with the forecast; entries add `wx`, `crew`, `lost`, `was`, `wasType`, `amendedAt`.

## Straight to BTC (2.10)
With the key and team password set (⋮ › Connect to BTC / Your actions; the key needs **Contents: read and write** on btc-drop), every ship is locked on the phone with the team password (the same lock as packs) and put in btc-drop at `inbox/<job hash>/<ship file name>.lock` (`dropSend`). The sheet says **Sent straight to BTC**. BTC's Actions checks that inbox every couple of minutes, files each day into the diary (a copy in its `data/phone` folder) and deletes it from btc-drop. **btc-drop is the only way (2.17):** no key → "Set up sending first"; no signal or GitHub saying no → the day waits (`shipLater`) and goes by itself when the phone is back online or the app opens. No email, share sheet or Downloads.

## iPhone: a taller top bar (2.16.1)
iOS 27 lays a hazy glass over the top of home-screen web apps. On an iPhone or iPad (the `ios` class on `<html>`) the top bar is taller: empty black under the haze, its buttons shifted down below it. Android and the PC are as before. Take the class away when Apple fixes it.

## @all-m&e (2.15)
`@all` is everyone in the job; `@all-m&e`, `@all-structures`, `@all-civil` (any team's name, letters and digits only) is everyone in that team. The project file carries the job's `teams: [{ id, name }]`; the line goes as `who: 'all-<team id>'` and BTC expands it. The @ list offers each team.

## One job is one job, and Forget a job (2.36, BTC 3.11, Darath 7 Dec)
Before BTC 3.11 each PC sent the job under its own record of it, so the same job came to the phone once per PC (and again each time a PC joined the job afresh): Settings › Job listed it three times. BTC 3.11 sends the job under the job's own id, the same on every PC (`project.shared: true`, and `was: [<that PC's old id>]`), and takes its old copy out of btc-drop. The phone folds any older copy into it (`foldOldCopies`: by its id in `was`, else by the same name), and once, for each old copy (`carried`), moves its lines, you and whatever was waiting to go to the job's one copy (`carryOver`, `mergeKept`), and moves anything still sitting in that copy's btc-drop inbox to the job's inbox (`inboxMove`), so nothing sent while BTC read another PC's inbox is left behind. A copy with nothing newer to fold into stays as it is.

**They owe us opens like an action card (Darath, 7 Dec):** a party, and an item in it, grow in place with the action card's own ease and timing (`setOwOpen`, `setOwItem`, `.ow-d` / `.ow-xd` like `.pa-d`), and the page scrolls only as far as it needs; the page is no longer drawn again on a tap, and Your actions no longer folds away while a party is open.

**Forget a job:** Settings › Job › **Edit**, then **Forget** on a job you don't use (not the one you're on), with Undo. It goes from the list and its lines stay on the phone; it comes back only if BTC sends it again, which a job deleted in BTC never does (`jobsForgot: { <job id>: <when> }`, `jobsShown`). `tools/testOneJob.mjs`.

## The whole job's chases, and today on the phone's clock (2.35, BTC 2.94.2)
They owe us shows every open chase on the job, like Following up › Whole team on the PC: someone else's is marked with who is chasing it (`mine: false`, `by`) and can't be swiped or closed here; only your own can. A chase's day is worked out on the phone's own clock (`locDay`), so a chase made in an NZ morning says "chased today", not "not chased yet".

## Every team's ITPs, each from its own Build (2.34, BTC 2.94, Darath 6 Dec)
Each team's Build sends its own areas, ITPs and clashes to btc-drop as `projects/<job hash>-<team hash>.btcteam` (`{ format: 'btcteam', made, project: { id }, team: { id, name }, areas, flowons }`; a job without teams sends one with team id `job`), beside the job file (`projects/<job hash>.btcpack`: people, parties, teams). The phone (`projSync` → `jobsFromDrop`, `jobWithParts`) reads GitHub and Cloudflare both, keeps the newest copy of each file (a copy on Cloudflare can be old when the work laptop couldn't reach it), and builds the job's areas from each team's part in the job's team order, an area name another team already has as `Aeration · Structures` (the same rule as Build). A team with no part yet keeps what the job file has for it. An ITP gone from a team's Build is gone from that team's next part, so it goes from the phones. Each file is unlocked once per version (`S.dropMemo`). `tools/testJobFromTeamParts.mjs`.

## They owe us (2.33, Darath 5 Dec)
The things you're chasing from outside parties (a `chase @Beca …` you raised in BTC: yours, nobody else's) sit under Your actions as **They owe us**, one row per party: their initials, role, how many are late and how many there are, worst first. Tap a party for **Call** and **Email** (from their contact in BTC's Outside parties) and what they owe, each with how late it is and when you last chased it ("chased today", "chased 2 Dec · 2×", "not chased yet"). **Swipe one right** when you've chased it: it says *Chased Beca today* with Undo, and goes to BTC on the next actions file (`actionsChased`, also on Close Day), which stamps the card once a day. Tap one for **They've sent it**, which closes it like Done. (Until 2.36 Your actions folded while a party was open.) With only chases open, Your actions doesn't show at all. The pack carries `kind: 'chase'`, `party: { name, role, contact }` and `chased: { last, n }`; what was chased here waits in `packChased:<job>` until it's sent.

## Your actions show as soon as it opens (2.32.1)

The actions kept on the phone are drawn on the home screen as soon as the app opens. Before, when BTC had nothing new, the list stayed empty until you went into a day and back (the 30-second look leaves the screen alone only once the list is drawn).

## Inspections, in the chat (2.32; in the day's chat from 2.32.2; added after review on a closed day from 2.32.3)

A checklist or a dimension check sent from BTC is a cyan card among your actions: its label, the drawing as a small
picture, who it's from and how many to do. A tap opens it to read; **Start check** opens today's chat with the check's
cyan bar pinned at the top (the drawing, the name, how far you've got, **End**). A tap on the bar shows the drawing full
screen with the size being asked ringed (pinch to zoom); on a checklist, the list with its ticks. BTC asks each size or
item as a bubble and you answer in the normal box, with the usual camera; your answer stays as your own bubble with its
photos, and only the thread changes, so the box and the keyboard never jump. What you type is read robustly
(`readReply`): any yes-word (y, yes, ok, okay, done, good, ✓…) ticks an item; any no-word (n/a, no, not possible,
incomplete, can't, missing, skip…) marks it not done, keeping your words as the reason; a size reads in mm, m or cm
(958, 958mm, 0.958 m, 95.8 cm, 1,200); `C 1200` or `C n/a no access` answers C (`3 ok` item 3 on a checklist);
`ok, new gasket fitted` ticks with a note; anything else is a note on the check. A tap on one of your answers asks it
again with your answer in the box to change. A photo on its own goes on the size or item being asked. Back pauses it
(the card says Carry on); End sends it to BTC straight away (a `type: 'insp'` line with its photos) and it goes into
your Field Notes; BTC gives it back to whoever sent it. Nothing passes or fails. The day's compile prints each one after
the photos as "1. Inspection record: <name>". An inspection can't be swiped away. Ended on a day you've already closed, it goes into that day
marked added after review (`afterReview`, printed on its record) and nobody is asked to sign the day again.

## Field Notes, by name (2.31.1)
The day's compiled page says **Field Notes** (as BTC calls them; no "site diary" left on screen), and **Share as PDF** names the PDF `Field Notes - Darath Ny - Thu 3 Dec 2026`, as BTC names its compiled field notes (`pdfName`).

## Notifications (2.30)

Your initials › Your actions › **Turn on notifications** (needs the Worker address and Cloudflare key above; Send through can stay GitHub only). This phone is then buzzed when you're given an action, nudged, or a P0 is raised for you. An action someone types on their phone for you (`@SR …`) buzzes you at once ("New from Alex Kerr" and the words); one given in BTC within a minute or two. The buzz carries nothing: the app (`sw.js`) wakes, unlocks what's new with the team password and writes the message, and never tells you the same action twice. **Notifications is an on/off switch** (2.30.1) showing the phone's own state; each time the app opens it signs this phone up with the Worker again, so a sign-up the phone interrupted mends itself. **Send me a test buzz** (2.30.1, once notifications are on) has the Worker buzz this phone with "Test from BTC" in a few seconds, to check the whole way round. On an iPhone, open BTC Walk from its Home Screen icon first (iOS 16.4 or later). Your actions also refresh every 30 seconds while Home is open, on GitHub too.

## Cloudflare, on trial (2.30)

btc-drop can also run on Cloudflare, which is faster: your actions arrive within 30 seconds while the app is open, and BTC files what you send within seconds. Your initials (top right) › Your actions takes the **Worker address**, the **Cloudflare key** (both from BTC's Settings › Phone packs) and **Send through**: GitHub only, Both (trial) or Cloudflare only. Save tests the address and key first. On Both everything goes both ways, so GitHub carries on if Cloudflare doesn't; BTC files each file once. Files are locked with the team password exactly as before, so Cloudflare only sees scrambled files. The quiet 30-second look leaves the screen alone when nothing changed. Nothing about any job is in this repo: the address and key are typed in on the phone.

## The job comes by itself (2.14, 2.29)
With the key and team password in (Settings › BTC; Settings is the square with your initials at the top right, 2.29), the phone looks in btc-drop's `projects/` folder and opens each `.btcpack` with the team password. Build sends it (`projects/<job hash>.btcpack`, the project file locked like a pack) by itself when anything in it changed. **The phone follows BTC (2.29):** a job it hasn't seen before is a new job in BTC, so it moves there by itself and says so ("Moved to …"), but only when the person on this phone is one of that job's people (or the phone has no job yet); any other new job is only listed in **Settings › Job** (8 Dec, SYNC-1). The old job's days stay on the phone (`jobsKnown` in the phone's storage), and each job keeps its own closed days. Otherwise it stays on a job picked by hand in **Settings › Job** (`jobPin`), else on the job it is on, else the newest with you in it. It looks each time the app opens or comes back (a minute apart at most); **Check now** in Settings › Job looks straight away. A newer copy of the same job updates people, areas, ITPs and clashes without touching your days. There is no project file to load any more and no Send now: actions and clashes go straight away and Close Day sends the rest.

## Settings (2.29)
You first (your initials on a coloured square, the same square as in the top bar), then Job (from BTC, updated when, its areas, ITPs and people; tap for every job the team password opens), You (signature), On site (Commissioning mode, Weather, as switches), BTC (connected or not), Help (how to write, the demo, free up space, the version).

## Polished on every phone (2.30)

A test agent, `tools/testPhoneWorkflows.mjs`, uses BTC Walk like an engineer on site, on an iPhone SE, an iPhone 15, a Pro Max, a Galaxy A and a Pixel 7: Home and Your actions (open, swipe done, Undo, pass on), Settings and each page in it, writing a day with the keyboard up (a note, an action with its chips, a clash, the @ list, an ITP line with three photos), editing and deleting with Undo, the photo viewer, searching, the day's page, the week, Evidence, closing a day with a signature, a P0 and Commissioning mode. At every step it flags words out of their box or cut off, text covered by something, text too faint or too small, buttons too small for a thumb, words against the screen edge, too many bright things on a screen, sheets off the screen and script errors, and keeps a screenshot of the whole screen (`/tmp/testPhoneWorkflows/<phone>/`). Run it after any change to how the app looks: `node tools/testPhoneWorkflows.mjs` with the folder served on port 8767.

What it found and 2.30 fixed:
- **Undo never covers what you logged.** The pill sits just above the box and its chips (on Home, above the buttons), and the day's lines make room under it.
- **Close Day:** your name and title sit properly beside the signature (no more "Sam RiversCommissioning Manager" or a cut-off Change), and Reviewer is a dark drop-down, not a white box.
- **Your signature** is drawn on a dark pad in light ink, and shows that way on the phone; what's saved and printed is still dark ink on paper.
- **Connect to BTC:** the key and password boxes run the full width, labels on the left.
- **Search every day** reads like the day: the line, then what kind it is in words (Note, Clash, @AK Action, ITP-06 3.2) instead of a dot.
- Bigger targets: Undo, LOG AS and the chips reach 40 px or more. Hour marks and "none yet" are easier to read; no text under 11 px.
- Rows of chips that scroll sideways fade at the edge, so it's plain there's more.
- Commissioning mode shows the green band only (the CX chip said it twice); tap the band to switch back.

## The day as a timetable (2.28)

A day has one header: ← the day ("Today, Sun 29 Nov", with Live or Closed, where you were and how many lines), search, and ⋮ (Compile this day, Settings). The app bar steps aside in a day; the job and the search of every day are on Home. The totals are filters: **All**, then each kind the day has; sending a line goes back to All. Lines read like a timetable: the time in its own column down one line, the words unboxed and bigger, and what kind it is in plain words underneath (Note, Clash, @AK Action, ITP-06 3.2). A faint hour mark sits between hours, and on today a lime **Now** line under the last one says where your next line lands.

## Swipes that work on iPhone and Android (2.27)

A swipe on an action card is always the card's, open or closed: right is done, left is pass on, the card follows your finger, and past a third of the way (or a quick flick) letting go does it. Android buzzes at that point; the iPhone label pops instead (iPhone web apps can't buzz). Undo is on the toast. Starting on an open card's Done or Pass on buttons doesn't swipe.
- **iPhone (Home Screen app):** BTC Walk's own swipe-back only starts in the outer 16 px of the left edge, never on Home (tap a card to close it) and never on a card. Before, a right swipe on an open card near the edge slid the whole page and closed the card.
- **Android:** the phone's Back takes a swipe from either edge, so BTC Walk adds no edge gesture and the cards sit 24 px in, clear of it.

## Calmer and easier to tap (2.26)

Home leads with your actions: the greeting is one line, the stat tiles are gone (the week's lines and photos sit on the **Week** tile, ITP lines on **Evidence**) and the demo note moves to the bottom. Only the main button is lime; "Close Sat 28" is orange like the warning it sits in. Section names are plain words, not shouted capitals. Every button is at least 44 px to tap, keyboard focus shows a lime ring, text selection and the cursor are lime, and movement eases out without overshoot. The swipe hint on your actions shows on your first three days, then it's learnt.

## Clashes go straight away (2.25)

A clash (or, in commissioning mode, a force) goes to BTC a few seconds after you log it, with actions, so Build adds the CL (or Commission the force) within minutes. Its photos follow with Close Day. Edit it before you close and the change goes too. The rest of the day, ITP evidence included, waits for Close Day.

## No more "shipped" (2.24)

A day says **Live** (today), **Open** (an earlier day not closed), **Closed ✓**, **Sending the change** or **Waiting for signal**. Nothing says shipped any more: actions go as you type, the rest with Close Day (⋮ › Send now still sends early).

## P0 and lessons (2.23)

`P0` (works physically stopped now) asks once: Yes keeps it P0, No makes it P1. A P0 sits first on Your actions, red and pulsing. Done on a P0 asks why it got there and what would have caught it earlier (and "Wasn't a real stop"); they go with the done (`actionsDone[].p0`) into BTC's Lessons learnt. `lesson.` at the start of a line is a lesson learnt (`type: 'lesson'`).

## Priority, the glow and signing (2.22)

- **Priority:** P1 shows on the card (red); open a card and it shows its P1 / P2 / P3 chip (red, amber, green, as on BTC's board) and a Priority line.
- **New cards glow until you open one** (or swipe it, or 12 hours pass), like hovering on the PC. It used to come off after 2 seconds on screen.
- **Signing:** drawing in the signature box no longer drags the sheet (or the edge-swipe back).

## No Ship (2.21)

There's no Ship button. Today: **Close Day** (sign, pick a reviewer), then the button reads **✓ Closed**. A day you didn't close shows **Close Fri 27** on home. Change a closed day (edit, add or delete a line) and it sends itself a few seconds later: BTC gives your reviewer a card to sign it again, listing only what changed. ⋮ › **Send now** still sends part-way through the day without closing it.

## Wings Friday (2.20)

**Turned off (2.38, Darath 10 Dec):** it no longer shows by itself. `BTCWalk.wings(true)` in the console still shows it.

Every Friday from 11:00 one person in M&E is drawn to buy everyone chicken wings, in either mode. The draw comes from the week and the team's initials (no server), so every phone and BTC on the PC show the same person, and nobody pays twice before everyone has paid once. Shown once per Friday to M&E (and All teams), never in the demo.

## Commissioning mode (2.19)

⋮ › **Commissioning mode** (shown to people in a team whose apps include Commission, everyone in a job without teams, and in the demo). The phone goes green: a ring round the screen, the **COMMISSIONING** band and the **CX** chip; tap either to switch back. It stays on until you do, even after the app is closed.

- A clash line is a **Force** (`S1-AIT-420 forced to 5 mg/L ; remove after the DO probe is calibrated`, or start with `force.`): BTC puts it on Commission's forces & bridges.
- `@` with a number in it is a **plant tag** (`@S1-LIT-421`); a tag written in the words of a force counts too. A photo on a tag is a **Tag photo**: BTC saves it into that tag's photos.
- **LOG AS** cycles Note › Force › Action › Tag photo. Notes and actions work as always. The phone doesn't know the plans: BTC works the plan out from the tag.
- The project file's `tags` (if it has them) are offered first after `@` while commissioning. Lines carry `cx: true`; types `force` and `tagphoto`.

## Tap a card to open it (2.18)
On **Your actions**, tap a card and it grows in place: the whole title, who it's from, who's chasing or on it, the ref, due and given dates, then **Mark done** and **Pass on**. One card is open at a time (opening another closes the first). Swipe is off on the open card and stays on the closed ones. The open card is a layer like a sheet: Back, the left-edge swipe on iPhone, or a tap on its header closes it. (Context notes and a checklist need BTC to send them in the pack; not there yet.)

## Swipe your actions (2.11)
On **Your actions**, swipe a row right for **done** (green) or left to **pass it on** (amber; pick a person from the team). Past a third of the row (or a quick flick) it goes; short of that it springs back. **Undo** shows for 6 seconds (at the top when a sheet is open). No tick circle from 2.12: swipe only.

## Actions sync straight away (2.12)
Everything about actions goes to BTC on its own, through btc-drop, without a ship: done and passed on (once Undo has run out), an action line you type (`@AK fit the guard by fri`, a few seconds after; edit it and it goes again), and **seen**. Each is a small file named `…_actions.btcwalk.txt` with `kind: 'actions'`, only those entries and `actionsDone` / `actionsPassed` / `actionsSeen: [{ id, file, at }]`, no notes or weather. **An action's photos go with it (2.31):** an action line's photos go in that small file, so BTC opens the card with them within the minute (`actPics`). The phone remembers they went (`picsSent` on the line, a signature of the photos); sent again (an edit, Close Day) the line goes with `photos: []` and `picsSent: <how many>`, and BTC keeps the ones it has, so each photo crosses btc-drop once. Clash and force lines still send their photos with Close Day. An edit to a line that already went goes again a few seconds later (2.31 fixes it waiting for the next sync). With no signal they wait and go when it's back, or with the next ship. **Quiet cards (2.13), colour in the edge (2.14.3):** dark tiles whose edge is violet when given, turning amber-brown by 7 days; NEW glows (bright violet edge, soft pulsing glow) until seen; the due date on the right (`6d late`, `today`, `Fri 27`), and the age as a small dot and day count (`3d`) going from purple when given to brown at 7 days (`given` in the pack). One someone gave you or nudged you about has a thin violet edge and "New from Alex · 20 min" at the top (`fresh` in the pack) until it's been on screen for 2 seconds, then it's seen (BTC shows the giver ✓ seen). A refresh keeps your place on the screen. Both go with the next ship: done as `actionsDone`, passed as `actionsPassed: [{ id, file, at, to }]` (`to` = the person's handle).

## Close the day (2.9; Close Day from 2.10)
The home screen's main button at the end of the day is **Close Day**; afterwards it reads **Send changes** when something changed, else **Closed**. A past day's page has its own **Close Day** at the foot until it's closed. The sheet: **See the page** (the day as it prints: weather on top, the day in numbers, lines by place with each line's photos under it as P1, P2…, the sign-off, then the photos full size), your signature and title (title from the project file's `role`), a **Reviewer** (anyone in the team, remembered; or nobody), then **Sign and Close Day**, which ships the whole day with `close` in the ship file. **⋮ › Send now, without closing** ships part-way through a day as before.

**Your signature** (⋮ › Your signature, or from Close the day): draw it with a finger, or take a photo of it on paper (the paper turns clear, cropped to the ink; `inkOnly` is kept in step with BTC's `topbar.js`). It stays on this phone (`kv 'sig'`); a copy goes only with a day you close.

## Your actions (2.8)
⋮ › **Your actions**: the GitHub key and the team password (from whoever set up Phone packs in BTC), once. The home screen then shows **Your actions**: your open actions and chases from BTC (P1 and late first, ↗ chase, ↙ raised by, who else is on it), fetched from the private repo `darathny-Bit/btc-drop` on open and whenever the app comes back, unlocked on the phone (PBKDF2-SHA256 → AES-256-GCM; the same as BTC's `packLock`). The last pack is kept for no signal. Tick one done and it leaves the list (Undo for a few seconds); the tick goes with the next ship (`actionsDone: [{ id, file, at }]`), which counts as something to ship even on a day with no lines. Nothing about the job is in this repo: the repo name and the key are all the app knows until you type them.

## Weather that gets to BTC (2.7)
A forecast that arrives after a day's lines were shipped used to stay on the phone. Now a day (last 14 days) whose forecast BTC never had, or an earlier day whose final forecast is newer than the one sent, counts as to ship on its own (**WEATHER TO SEND** in the ship sheet); each ship remembers what it sent (`wxsent:<project>:<day>`). ⋮ › Weather shows where it stands: the last forecast, MET Norway's answer if it refused (403, 429) or no signal, and how many days of weather are still to ship; tap it to **Try now**.

## Compile a day (2.6)
In a day, the page button (top right) compiles it as a Field Notes page in BTC's print colour: the job and who, the weather (the day's first forecast and what was logged), the lines in places with their photos three across, the clashes and actions raised, and a sign-off. **Share as PDF** opens the phone's print box (Save as PDF, or share it from there).

## Parties (2.4)
Outside parties for the job (Beca, the Engineer, CCC) come from the project file (`parties`). Type `@` and they're offered with their role. An @ that isn't a person or a place (letters only) is a party: a new one is remembered on this phone and shipped to BTC, which adds it to the job's list. Each item runs one way: **↗ chase** (they owe us) or **↙ from** (they raised it, ours to do). `chase @Beca` and `from @Beca` say it; otherwise a raising word (asked, comments, query…) or a team member beside it makes it ours, else a chase. Tap the chip to turn it round (it changes the words).

## The two files
BTC Walk only talks to BTC through two files.

**Project file** (`.btcproject`, made by BTC's Build: ⋮ › Phone project file…), loaded once per phone and again when the job changes:
```
{ "format": "btcproject", "v": 1, "made": ISO time,
  "project": { "id", "code", "name" },
  "people": [{ "name", "handle", "team": true }],
  "parties": [{ "name", "contact", "role" }],   (2.4)
  "areas": [{ "name", "itps": [{ "code", "title", "lines": [{ "no", "text" }] }] }],
  "flowons": [{ "no", "area", "itp", "desc", "action" }] }
```

**Ship file** (`<code>_<you>_<day>.btcwalk.txt`: JSON; the name is kept from when it went by email), what Close Day sends through btc-drop:
```
{ "format": "btcwalk", "v": 1, "project": { "id", "code", "name" }, "shippedBy": { "name", "handle" }, "shippedAt",
  "entries": [{ "id", "day", "time", "type": "note|flowon|action|itp", "raw", "text", "action", "who", "party", "dir" (chase|ours, 2.4), "area", "itp", "line", "tag",
                "location", "priority", "due", "photos" ([data URL, …], 1.9), "photo" (the first, for BTC before 2.24), "edited" }],
  "walks": [], "closures": [], "actionsDone": [{ "id", "file", "at" }] (2.8), "close": { "date", "at", "sig" (PNG data URL), "title", "reviewer" (initials or "") } (2.9), "parties": [{ "name", "role", "contact" }] (new on this phone, 2.4) }
```

## Updates (2.0.1)

The app checks `version.json` each time it opens or comes back on screen, straight from the site; a newer version shows a lime bar, **Tap to update**. Lines live in the phone's storage, so updating never touches them. When releasing, change `VERSION` in `app.js` and `version.json` together (and the `?v=` numbers in `index.html` and `sw.js`, and `CACHE` in `sw.js`).

## This repo
App code only: `index.html`, `app.js`, `styles.css`, `sw.js` (keeps the app working with no signal), `manifest.webmanifest`, `icons/`. **Never commit a project file, a ship file or anything from a real job.** The demo job is made up.

## Ship as often as you like
Each ship is its own file (the time is in the name) and carries the whole day; BTC files each line once. Edit or delete a line after shipping and the day shows **CHANGED · RESHIP** until you ship again: BTC then updates the edited line (marked edited on the phone) and takes deleted ones out (`removed` in the ship file).
