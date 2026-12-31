# Wen's Cabs — Log

## 2026-12-30 — Ceramic city, sound and offline game

**What got better.** Pitch A now has a 3D glazed-ceramic city, distinct venues and cars, crowds across the canal, original synthesized music and effects, saved settings, opening hints, a celebration banner, and ending statistics. The title screen offers all four later practice shifts. The whole city stays in view. play.html and docs/ contain the offline game.

**Results.** 39 tests, coverage and build passed; offline browser controls passed. Details are in FUN.md.

**What went wrong.** The first camera still cut off part of the city at the start. The final camera shows the whole city throughout. Software-rendered browser tests were slow and twice failed on timing; the hardware-rendered run passed.

## Unfinished

- The Phase 2 fun gate has not been confirmed by three fresh players. Fresh-player and independent code reviews of later phases were not run.
- taketurn/casual.py was not written. No concept images or concept-art review were made; the art was drawn directly in code.
- The remaining live TakeTurn soaks, final TakeTurn replay checks, exported videos and clips were not completed. The live level 5 soak lost 5 of 8 runs.
- Nobody has listened to the music and effects. The biggest moment celebrates visually but does not stop game time.
- Some short shifts remain unbalanced: buying many vehicles or using a fixed route can still win. See the earlier measurements in FUN.md. On seed 8 of the full evening, script.py previously failed to collect Bao even though the on-screen advice named a car.
- The game is designed for desktop keyboard and mouse; a full manual human playthrough of the final build was not recorded.
- The game has not been published and no release feedback has been requested.

## 2026-12-30 — Phase 2 second revision: fleet orders and later choices

**What got better.** The player now commands routes and garages, has later investments, decides which cars may be lent, and gets clearer festival, status and loss messages. Pitch A is unchanged. A gray title screen, saving and continuing, practice shifts, and a return path from the ending were added so a full game can be played from title to end.

**Results.** npm run check passed 39 tests and built the game. Following advice won 6/6 full evenings; four opening taxis, buying everything and both fixed networks won 0/6. Browser controls and genre proofs passed. See FUN.md.

**What went wrong.** An early version made fixed networks too strong and created festival visitors whose destination was the place they stood. Both were corrected. A first TakeTurn soak on three full evenings did not finish any fight in several minutes and was stopped; shorter levels are better suited to live soaks.

**Next.** Charles asked to continue through the remaining phases without waiting for another fresh-player review. The lack of that review remains recorded.


## 2026-12-30 — Phase 2 revision after fresh players

**What got better.** Three fresh players all liked the first closings and the first van, but only one would play again. The opening is unchanged. The full evening is now 16 minutes instead of 23. From 5:30, announced groups leave Apartments and Station between venue closings; later, two venues close together. From 11:00, Sorel's six-seat cars announce a group discount at one venue and then recharge, so the player changes where to compete. Pitch A and the gray look remain.

**Other fixes.** Pausing no longer accumulates time. Advice is steadier, names drivers plainly, recommends large enough vehicles, lets parked drivers rest, and explains how to link garages. Fare controls show choices before applying them, and a new route starts at the suggested fare. Space dispatches to any open place. The loss screen names the actual result and the largest loss, and a warning appears before groups walk away. The header shows the festival goal and wage increase from the start. Map labels no longer overlap in the checked bookmarks. Later short bookmarks now ask the player to redraw routes. Two sounds starting together no longer throw an error that can stop the game loop.

**What went wrong.** The first generated TakeTurn scripts used s.get, which TakeTurn does not support. The next runs used the existing TakeTurn connection, which did not expose the new fields; routing and fare rules were disabled in those runs, so they were discarded and rerun after reopening TakeTurn. first.py is now regenerated with script.py and still differs only in its fare rule.

**Results.** npm run check passed 34 tests and the build. On level 3, first.py won 2/20 and script.py won 18/20; person.py and screen.py each won 3/3. Buying four taxis at the start lost 8/8 full evenings offline and lost the TakeTurn runs on levels 3 and 4. Details and remaining faults are in FUN.md.

**Next.** Stay at the Phase 2 gate until three new fresh subagents would play again. Phase 3 has not started.

## 2026-12-30 — Phase 2, sprint 1.1: find the fun

**What got better.** The rough game now has two mechanics, routes and fleet management. Each was tried in three gray variants; pitch A was kept. A1, riders leaving together when signs go dark, and B1, wages on the clock with cheaper parking, were kept. The other variants remain only as comparison levels. Together the two mechanics changed more endings and separated good and new players more clearly. FUN.md contains the measurements and both genre proofs.

No subagents were available, so the same agent built and reviewed both mechanics. The first moving version ran as TakeTurn attempt 6.

**What was thrown out or corrected.**
- TakeTurn scripts cannot import sibling modules. A generator now writes standalone scripts. Editing players.py without regenerating left old behavior in place.
- Giving driver traits to every short room hurt those rooms, so habits apply only to the full evening.
- Later short bookmarks charged too much in wages; their wages were halved.
- The first advice lost or parked too many cars. It now waits between purchases, reserves wages, parks fewer cars and resumes them.
- first.py differs from script.py by one line, so the difference is only the fare rule.
- The top panel covered two venue labels; the camera was moved to show more of the city.

**What the runs showed.** On level 3, seed 906751372, charging $6 lost and matching fares to riders and Sorel won. Across 20 seeds, first.py won none and script.py won all. person.py and screen.py each won three of three. In the full evening, a permanent network that cuts fares to $2 at the festival reached the festival and went bankrupt.

Final `npm run check`: 27 tests passed, 95.99% of lines in src/rules covered, and the build succeeded. Browser checks of Q, W, holding W during Q, E, R, Space and mouse dragging passed.

**Review received during Phase 2.** A separate review found that a permanent network with a festival fare cut could win lazily; Sorel's fixed prices made fares predictable; decisions could run out after garages linked; drivers differed mainly by seats; P19 relied on a bookmark; and DESIGN.md contradicted itself. The fixes are recorded in the review table of PLAN.md and in DESIGN.md. Pitch A was unchanged.

**Next.** Sprint 1.2 is Phase 3, after the Phase 2 gate. Later balancing should reduce the success of buying everything in short shifts and fixed routes in the combined short evening.

## Earlier

- Phase 1: planned the design, acceptance tests and milestones (c594bfb).
- Setup: rough Wen's Cabs game connected to TakeTurn (6d9df3d).
