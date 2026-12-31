# FUN — Wen's Cabs

## Presentation and offline release

The rules were not changed after commit 7813b68. The measurements below still describe those rules.

npm run check passed: 39 tests, 90.04% rule-line coverage, and a successful build. The standalone play.html was opened from disk in Chrome with the network disabled. tools/controls.mjs passed, including Q, W, E, R, Space, mouse routing, garage links, moving a whole route, saving, continuing and reaching an ending. It recorded no browser exceptions and no external requests, and found no overlapping labels in the level 3 (1600×1000) and level 4 (1280×720) checks. Two earlier browser runs using software rendering failed while waiting for controls to appear; the successful run used the NVIDIA GPU.

On the NVIDIA GPU, the festival view ran at about 60 frames per second. With software rendering it ran at only about 3–6 frames per second at 1600×1000.

The docs folder was served locally. A festival practice shift played normally to a loss, and Enter restarted it. A prepared full-evening save near the end displayed the winning screen and restarted. Music and reduced-motion settings persisted after reloading.

Live TakeTurn soak 2026-12-30-08, level 5, script.py, seeds 1–8: **3 wins, 5 losses, no crashes**. Two losses were inability to pay drivers and three were festival score losses. script.py does not use the improved short-festival advice.

No person has listened to the new music and effects.

## Latest: fleet orders, later investments and festival clarity

The previous review by three fresh players ended with two who would not play again and one who would. Those reviews were of the preceding build. **The Phase 2 fun gate has not been passed by fresh players:** no new set of three fresh players has reviewed this build. Charles then asked to continue toward the whole game.

Changes:
- With three or more cars, the normal controls select whole routes or garages. Players can plan a move after closing or at the festival, or let a team follow crowds. Individual drivers remain optional. Q, W, E, R and Space are unchanged.
- Upgrades start at 3:00 and garages at 3:40 in the full evening. Announced outings start at 3:30, every 45 seconds. From 6:00, cash can sponsor neon or build workshops; from 11:00, Wen can host the festival, including repeat hosting and return trips.
- Only cars the player permits are lent between garages. A manual reassignment or the start of the festival revokes permission.
- The festival score is shown from the start, with warnings from 11:00. Returning regulars bring up to 60 riders back. At 14:00 most festival crowds move to two announced venues. Festival visitors now return to Apartments or Station instead of being given their gathering venue as a home.
- Status and warnings identify uncovered riders and suitable vehicles. Loss messages name the route that lost the most riders and its main cause.

### Offline results

Advice, four opening taxis, buy everything and fixed networks: node tools/playtest.mjs 1,2,3,4,5,6.

| Player | Wins |
|---|---|
| Following advice, full evening | 6/6; final cash $1,299–$2,063 |
| Four opening taxis, full evening | 0/6 |
| Buy everything, full evening | 0/6 |
| Permanent network, festival fare $2 | 0/6 |
| Permanent network, festival fare $4 | 0/6 |
| Following advice, levels 2 / 3 / 4 / 5 / 98 | 3/6, 6/6, 5/6, 5/6, 3/6 |

Before this revision, the advice player finished full evenings on seeds 1–4 with $2,749–$3,341. On the current six full evenings, every advice suggestion was accepted and no waiting rider had their own location as a destination.

TakeTurn player scripts run offline with tools/compare_players.py:
- Level 3, 20 seeds: first.py 2/20, script.py 20/20.
- Full evening, 20 seeds: script.py 18/20, with no refused actions; final cash $367–$2,590. Seed 5 lost the festival 603–677. Seed 8 carried only 912 riders and the script failed to send a car for Bao, although the on-screen advice named a car. The first plan won 9/20 full evenings, with 10 refused actions, in the run immediately before the last small script fixes.
- Full evening, seeds 1–3: person.py 3/3, screen.py 3/3, four-taxis 0/3, buy-everything 0/3.

The script player still changes routes fairly often; the on-screen advice moves teams less often. On seeds 1–6, following advice caused 23–35 team route orders and 22–31 single-car route orders per full evening, including newly bought cars.

npm run check: 39 tests passed, 90.04% of rule lines covered, build succeeded. tools/proofs.mjs passed. tools/controls.mjs passed keyboard, mouse, label layout, moving a whole route, saving and continuing, and returning from the ending to the title.

Remaining faults: short levels 2 and 98 are still won only half the time by following advice. On short level 4, buying four taxis at the start won 2/6 and buying everything won 1/6. Some scripted full evenings still finish with over $2,000. Screens and script players can still suggest more individual moves than ideal.

## Predictions, written before comparing variants

- Route mechanic: A1, where everyone leaves together when signs go dark, should reward reading the situation most (sign 1) and separate good, new and lazy players (sign 2). A2 releases groups continuously, so timing should matter less. A3 leaves visitors apart at the curb for two seconds, giving Sorel more chance to take them; it should still reward timing.
- Fleet mechanic: B1, clock-based wages and cheaper parking, should make choosing taxi, van or saving meaningful. B2 charges for every trip, including empty trips; always buying vans should be worse. B3 takes 40% of fares and should reduce the benefit of $2 fares. Every variant should rank good > new > lazy, but B1 is predicted to have the clearest gap.
- Combined: buying the vehicle that fits the chosen route should make the gaps in signs 1 and 2 larger than in either room alone.
- Controls: the dull room and the hidden-luck room should fail signs 1 and 2.

## Results without drawing

Command: python taketurn/fun.py --seeds 8. Wins out of eight seeds, with average riders delivered in parentheses. No subagents were available; I ran all comparisons myself.

| Level | Good | New | New plus rules | Lazy | Moment changes: other choice / tiny pause | Original better / other better | Signs 1 and 2 |
|---|---|---|---|---|---|---|---|
| 90: A1 closing groups | 6/8 (32.2) | 2/8 (23.9) | 3/8 (29.8) | 0/8 (12.1) | 7/20 / 6/20 | 7 / 2 | pass |
| 92: A2 groups leave when four meet | 8/8 (39.1) | 3/8 (27.5) | 6/8 (34.6) | 0/8 (14.0) | 7/20 / 5/20 | 4 / 4 | pass |
| 93: A3 groups form at curb | 6/8 (34.9) | 1/8 (22.6) | 5/8 (36.4) | 0/8 (12.9) | 6/20 / 5/20 | 4 / 3 | pass |
| 91: B1 clock wages | 7/8 (36.0) | 4/8 (30.1) | 5/8 (33.1) | 0/8 (9.4) | 11/20 / 6/20 | 6 / 5 | pass |
| 94: B2 pay per trip | 6/8 (38.5) | 4/8 (30.1) | 5/8 (32.0) | 0/8 (9.4) | 9/20 / 6/20 | 7 / 4 | pass |
| 95: B3 commission | 6/8 (33.9) | 4/8 (30.1) | 4/8 (30.4) | 0/8 (9.4) | 12/20 / 7/20 | 7 / 5 | pass |
| 98: Combined | 6/8 (56.9) | 1/8 (39.5) | 4/8 (51.2) | 0/8 (12.9) | 13/20 / 8/20 | 4 / 9 | pass |
| 96: Dull control | 8/8 (26.6) | 8/8 (14.1) | 8/8 (25.4) | 8/8 (14.1) | 3/20 / 1/20 | 3 / 0 | rejected |
| 97: Hidden-luck control | 5/8 (30.9) | 5/8 (21.8) | 3/8 (25.2) | 4/8 (6.9) | 14/20 / 6/20 | 5 / 10 | rejected |

A changed ending means a different win or loss, or a difference of at least three delivered riders. The tiny pause delays the same action by 0.25 seconds.

## Fixed players

| Level | Fixed player wins out of 8 |
|---|---|
| 90 | always-fare-2: 1, always-fare-4: 2, always-fare-6: 0, always-venue-1: 1, always-venue-2: 0 |
| 91 | always-taxi: 5, always-van: 4, always-save: 0, buy-everything: 6 |
| 98 | always-fare-2: 5, always-fare-4: 6, always-fare-6: 0, always-taxi: 4, always-van: 5 |

## TakeTurn on each variant

Attempts 7–24, seed 1, before the later full-evening and advice changes. Good / new / lazy:

| Level | Good | New | Lazy |
|---|---|---|---|
| 90 A1 | won | won | lost |
| 92 A2 | won | lost | lost |
| 93 A3 | won | lost | lost |
| 91 B1 | won | lost | lost |
| 94 B2 | won | lost | lost |
| 95 B3 | won | lost | lost |

## Kept and removed

- Kept **A1**, groups leaving when signs go dark. Several route variants passed; A1 is the clearest and matches the pitch. A2 and A3 are no longer main rules and remain only as comparison levels. A2 separated the new player less.
- Kept **B1**, wages on the clock. Parking and saving money are easy to see. B2 charges for every trip, which makes the cost of an idle fleet less obvious; B3 made low fares less dangerous because drivers also earned less. Both remain only as comparison levels.
- Climbing: Sorel's cheaper cars now attract only as many riders as those cars can hold. The route room now requires $165 at the end, because always charging $2 had matched adaptive fares. Advice waits between purchases, leaves money for wages, and avoids parking most of the fleet.
- Combined is better than each room alone on sign 1: other choices changed 13 of 20 endings, against 7 in A1 and 11 in B1. On sign 2, good beat new by 5 wins, against 4 in A1 and 3 in B1.
- Both controls were rejected: nobody could lose the dull version, and skill did not decide the hidden-luck version.

## Combined game, signs 3–7

- **3. Open:** a middling player won 13/20. Of runs ahead at halfway, 11/17 won; of those behind, 2/3 won. 12/20 runs changed leader and 10/20 ended close.
- **4. Dead time:** longest gap between decisions by that player was 9 s; average 8.75 decisions in 30 s. The full evening has an intentional quiet shift from 15:00 to 15:45.
- **5. Seeds:** 20 seeds produced 20 different action sequences. Replaying recorded moves won 13/20 on the original seed and 7/20 on another seed.
- **6. Shortcuts:** the best of nine fixed route-and-fare patterns, Noodle Hall at $2, still won 8/20. That exceeds the Milestone 3 limit of four wins in twenty and remains a fault.
- **7. Growth:** full evenings 1–5: adaptive play won 5/5; keeping only the first part's taxi purchases won 0/5. A player deciding once every three seconds won 4/5 and lost more riders to walking in the last third (18–176 per run) than adaptive play (0). Late shows, larger cars and the festival reversal add later decisions.

## Phase 2 comparison series

### Genre proofs

Command: `node tools/proofs.mjs`.

**Tycoon.** From the same save, compared a taxi, a van, a garage and saving over 150 seconds with two Night Market closings.

| Demand | Taxi: riders / cash | Van: riders / cash | Garage: riders / cash | Save: riders / cash |
|---|---|---|---|---|
| 72 riders, mostly groups | 13 / $260 | 72 / $442 | 13 / $173 | 13 / $331 |
| 150 single riders | 150 / $808 | 150 / $754 | 108 / $553 | 108 / $711 |
| No riders | 0 / $208 | 0 / $154 | 0 / $121 | 0 / $279 |

With groups, the van delivered 71 riders in groups, earned $288, paid $56 in wages and cost $90. The taxi cost $50 and paid $42 in wages. With no demand, every purchase lost money compared with saving.

**Simulation.** The baseline with 6 market visitors repeated exactly. The market closed at 5 seconds and the first riders reached home at 9 seconds in both the baseline and the changed run. After changing only the crowd to 18 visitors, 18 riders were home at 30 seconds, against 6 in the baseline; at 10 seconds, however, only 4 of the larger crowd were home because they queued in groups. With zero visitors, nobody was delivered. Reset restored the initial game.

### TakeTurn comparisons

- Live run: attempt 25, level 98, started with one rule. Five rules were added one at a time during play. It lost; attempt 26 began and the run was stopped.
- Level 3, seed 906751372: `taketurn/first.py` acted immediately and lost at 28 seconds because most routes charged $6 (attempt 27). The message on screen named the $6 fares. Only the fare rule differs between first.py and script.py, on one line. script.py won the same seed with 113 riders against Sorel's 39, and five rules acted (attempt 28).
- Soaks on level 3, 20 seeds and 4 sessions: first.py won 0/20; script.py won 20/20. Both soaks produced 20 different result hashes. Of the first plan's losses, 15 named high fares and 5 ended earlier because it could not pay drivers.
- person.py won level 3 seeds 1, 2 and 3 (attempts 29–31). screen.py also won all three (attempts 32–34).
- Further TakeTurn runs on seed 1:

| Level | Good | New | Lazy |
|---|---|---|---|
| 96 dull control | won (35) | won (36) | won (37) |
| 97 hidden-luck control | lost (38) | lost (39) | lost (40) |
| 98 combined | lost (41) | won (42) | lost (43) |

On seed 1 of the combined short evening, the new player happened to win and the good player lost. Across the eight simulated seeds, the good player still won more often.

- Replay: `taketurn-host run taketurn/first.py --from 28 --at 5 --fast --acts driver --wait --limit 40`. Attempt 44 took over the winning attempt 28 after 5 seconds and switched fares to $6. It lost at 28 seconds, carrying 35 riders against 113 in the original.
- Final rules-only check: `python taketurn/fun.py --seeds 8 --full`. All six variants and the combined level passed; both controls were rejected. Over 100 combined moments, another choice changed 43 endings and a tiny pause changed 29. In five normal full evenings, adaptive play won 5, the Night Market moment occurred 5 times, and the permanent network won 0.

### Permanent network

Command: `node tools/network.mjs`. The permanent network reached the festival on seeds 1–3 with 16 cars, cut every fare to $2, and lost all three because it could not pay drivers after Sorel answered with $1.

## Self-review

No fresh subagents were available. My own assessment is that I would play again because choosing a venue now determines which groups need a van later, and the choice between a taxi, a van and saving depends on the crowd. This is not a review by three fresh players, so that gate item remains unverified.

## Revision after three fresh players
The fresh players all liked the first closings and the first van. Of the three, one would play again and two would not. They found the middle repetitive and reported problems with pausing, advice, labels, loss explanations, buying without adapting, dispatching, the festival goal and fares. The changes are in the current revision section of DESIGN.md. The results above are from before those players; this section is the remeasurement. The Phase 2 gate remains open.

### Fun signs

Command: python taketurn/fun.py --seeds 8 --full. This run preceded a small change that also holds the opening advice steady.

| Level | Good | New | New plus rules | Lazy | Sign 1 | Sign 2 |
|---|---|---|---|---|---|---|
| 90: A1 closing groups | 4/8 (30.6) | 2/8 (23.9) | 4/8 (28.2) | 0/8 (12.1) | fail | pass |
| 92: A2 groups leave when four meet | 8/8 (36.5) | 3/8 (27.5) | 5/8 (33.8) | 0/8 (14.0) | fail | pass |
| 93: A3 groups form at curb | 6/8 (35.2) | 1/8 (22.6) | 3/8 (30.5) | 0/8 (12.9) | pass | pass |
| 91: B1 clock wages | 7/8 (36.0) | 4/8 (30.1) | 5/8 (33.1) | 0/8 (9.4) | pass | pass |
| 94: B2 pay per trip | 6/8 (38.5) | 4/8 (30.1) | 5/8 (32.0) | 0/8 (9.4) | pass | pass |
| 95: B3 commission | 6/8 (33.9) | 4/8 (30.1) | 4/8 (30.4) | 0/8 (9.4) | pass | pass |
| 98: Combined | 7/8 (55.4) | 1/8 (39.5) | 5/8 (52.9) | 0/8 (12.9) | pass | pass |
| 96: Dull control | 8/8 (26.6) | 8/8 (14.1) | 8/8 (25.4) | 8/8 (14.1) | fail | fail |
| 97: Hidden-luck control | 4/8 (35.5) | 5/8 (21.8) | 6/8 (25.8) | 4/8 (6.9) | fail | fail |

Levels 90 (A1) and 92 (A2) failed sign 1. On level 90, another choice changed 5 of 20 endings and a tiny pause changed 8; the good player still beat all five fixed players. On level 92, another choice changed 8 endings and a tiny pause changed 6; the original and the other choice were each better twice. The combined level and the other variants passed, and both controls were rejected as intended.

Combined level 98: a middling player won 11/20; the longest stretch without a decision was 9 seconds; 20/20 action sequences were distinct. The best fixed pattern, venue 2 at $2, still won 8/20. In five full evenings, adaptive play won 5/5, buying only early won 0/5, a slower player won 5/5, the Night Market moment occurred 5/5 times, and the permanent network with a festival fare cut won 0/5. The slower player let more people walk home in the last third (110 total) than adaptive play (0).

### Advice and buying

Command: node tools/playtest.mjs 1,2,3,4,5,6,7,8.

| Level | Follow advice | Buy four taxis at the start, then do nothing else | Keep buying taxis and garages without redrawing routes |
|---|---|---|---|
| 0 full evening | 8/8 | 0/8 | 0/8 |
| 2 vans and followers | 3/8 | 0/8 | 0/8 |
| 3 shared garages | 8/8 | 0/8 | 1/8 |
| 4 bigger driverless cars | 8/8 | 2/8 | 1/8 |
| 5 festival | 5/8 | 0/8 | 0/8 |
| 98 combined | 4/8 | 0/8 | 0/8 |

The permanent network that cuts every fare to $2 at the festival lost all eight full evenings; the permanent network at $4 won one of eight. Following advice also won 3/8 on level 1 in a separate check. Advice therefore still loses some short bookmarks.

Other offline players on seeds 1–4: lazy.py won 0/4 on the full evening, 0/4 on level 3 and 1/4 on level 4. buy-everything.py, which also reroutes and changes fares using the winning plan's other rules, won 0/4 full evenings, 4/4 on level 3 and 2/4 on level 4. On full-evening seeds 1 and 2, script.py won both and always-fare-4 won one. Advice-following and script.py are different winning plans for the full evening; level 3 was also won by always-van and always-fare-4.

### Genre proofs

node tools/proofs.mjs now skips announced outings in the tycoon proof so that its demand stays controlled. With 72 mostly grouped riders, taxi / van / garage / save delivered 13 / 72 / 13 / 13 and ended with $260 / $442 / $173 / $331. With 150 single riders: 147 / 145 / 108 / 108 riders and $796 / $734 / $553 / $711. With no riders, saving ended with $279, more than any purchase. The simulation repeated exactly: 6 visitors were all home by the 10-second sample; with 18 visitors, 4 were home at 10 seconds because they queued and all 18 at 30 seconds. Zero visitors delivered nobody, and reset restored the initial game.

### Browser controls

node tools/controls.mjs passed Q, W, holding W during Q, E, R, Space and mouse dragging. The opening route defaulted to $2, matching the advice. After pausing for 12 seconds, the clock advanced 0.30 seconds around resuming. Space sent free cars to Apartments. Q and two Garage badges linked the garages on levels 3 and 4. At 1600x1000 and 1280x720, all place labels were visible and no labels overlapped or sat under the header or controls.

### TakeTurn

Commands used TAKETURN_PORT=47900. first.py and script.py differ by one line, the fare rule.

- taketurn-host soak taketurn/first.py --level 3 --seeds 20 --sessions 4: won 2/20 (soak 2026-12-30-05).
- taketurn-host soak taketurn/script.py --level 3 --seeds 20 --sessions 4: won 18/20 (soak 2026-12-30-06). Both losses ended at 72 riders against a target of 75, although Wen beat Sorel. Both soaks produced 20 different result hashes.
- person.py, level 3, seeds 1–3: won 3/3 (attempts 57–59). screen.py, same seeds: won 3/3 (attempts 60–62). No rule failed.
- script.py won level 3 and level 4 on seed 1 with all six rules acting (attempts 55–56).
- four-taxis.py lost 3/3 on level 3 and 3/3 on level 4.
- script.py won 2/3 on level 4 and 2/3 on level 5, seeds 1–3. These later short bookmarks remain harder.
- An earlier batch of TakeTurn runs is discarded: the existing connection did not expose the new event fields, so the routing and fare rules stopped. Reopening TakeTurn exposed those fields, and all runs above are from after that.

npm run check: 34 tests passed and the build succeeded.

### Remaining gate items

- Three new fresh subagents have not reviewed this revised build.
- Following advice wins every tested full evening and the TakeTurn level 3 runs, but loses some runs on several other short bookmarks.
- Sign 1 failed on mechanic levels 90 and 92 in this remeasurement.
