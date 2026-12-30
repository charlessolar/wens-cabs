# FUN — Wen's Cabs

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
