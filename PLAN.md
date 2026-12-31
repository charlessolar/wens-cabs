# PLAN — Wen's Cabs

Current status: Charles asked to continue past the Phase 2 gate. The full evening, practice shifts, ceramic presentation, sound and offline play.html are now available. See the latest LOG.md entry for what remains unfinished. The entries below preserve the earlier planning history.

Book: [llms.txt](https://taketurn.favur.dev/book/llms.txt) · [genre-tycoon.md](https://taketurn.favur.dev/book/genre-tycoon.md) · [genre-simulation.md](https://taketurn.favur.dev/book/genre-simulation.md). Chapters below are beside these; use the local copies. Budget: 60 minutes after setup.

## Milestones

| Milestone | Goal | Work | Must pass |
|---|---|---|---|
| M1 — First playable | Fun gray game: routes, groups, fares, purchases; title to ending in gray | Phase 2 (12 min), sprint 1.1; Phase 3 (5 min), sprint 1.2 | All M1 tests; Phase 2 and 3 gates |
| M2 — Perfect minute | Finished look and sound for the Night Market closing | Phase 4 (4 min), at most 4 generated pictures; Phase 5 (11 min), sprint 2.1 | All M1–M2 tests; Phase 4 and 5 gates |
| M3 — Whole game | Canal, shared garages, larger driverless cars, festival, saves, full presentation | Phase 6 (15 min): sprint 3.1 systems and content; sprint 3.2 presentation and balance | All M1–M3 tests, including S01 |
| M4 — Release | Offline play.html, README, clips, report | Phase 7 (8 min): checks and repairs | Every test on play.html |

Every milestone plays from start to end, with some sound. Put rough versions of risky promises into M1 early. If short of time, cut optional experiment mode and decoration, never a promised feature. Each sprint ends with review, climbing, npm run check, saved tests, taketurn/screen.py, LOG.md and a commit.

## Milestone 1 tasks

Sprint 1.1: the player can route taxis to lit venues and buy vans to carry home the groups that leave.

| Task | Owner | Chapter | Files | Waits for | Status | Done when |
|---|---|---|---|---|---|---|
| T1. Shared types, data, bookmarks, CODE.md | Coordinator | brief.md, team.md | src/rules/types.ts, src/data/, taketurn.json, CODE.md | — | Done. Shared data and levels load; TakeTurn connects. | Check passes; TakeTurn still connects; levels load |
| T2. Mechanic room A: routes and groups; 3 rules variants | Subagent A | rules.md, choices.md | src/rules/riders.ts, src/rules/venues.ts, tests/riders.test.ts, taketurn/room-a.py | T1 | Done. Three route variants compared on eight seeds; A1 kept. | P02, P04, P05, P18; three players compared |
| T3. Mechanic room B: vehicles versus wages; 3 rules variants | Subagent B | genre-tycoon.md, genre-simulation.md, rewards.md | src/rules/fleet.ts, src/rules/economy.ts, tests/economy.test.ts, taketurn/room-b.py | T1 | Done. Three fleet variants compared; B1 kept; tycoon and simulation proofs passed. | P07, P08, P11, G01; three players compared |
| T4. Gray controls, then fun.py and player scripts | Subagent C | controls.md, tests.md | src/main.ts, src/draw/, src/screens/, taketurn/fun.py, taketurn/players.py | T1 | Done. Browser keyboard and mouse checks passed; fun.py rejected both controls. | Real-key run of P05–P10; F08 rejects dull and random versions |
| T5. Combine mechanics; rough Sorel and later promises | Subagent A | rules.md, enemies.md, shape.md | src/rules/, tests/ | T2, T3 | Done. Combined signs 1 and 2 improved over each mechanic alone. | Combined fun signs improve; win and loss; P13, rough P14–P15 |
| T6. Live play, losing/slow/screen scripts, soaks, climbing | Coordinator | tests.md, feedback.md | taketurn/script.py, taketurn/first.py, taketurn/person.py, taketurn/screen.py, FUN.md | T4, T5 | Done. First plan 0/20, winning plan 20/20; slow and advice players 3/3 each. | Phase 2 gate passes |

T3 uses a fixed rider supply from the T1 interface until T5. T4 owns the shared scripts; A and B keep their own test scripts.

Sprint 1.2: write UX.md, connect all screens in gray (experience.md, screen.md, controls.md), and write taketurn/casual.py. Done when E03 and available parts of E05 pass, and all M1 tests are rerun.

Later chapters: M2 art.md, style.md, models.md, threejs.md, animation.md, feedback.md, music.md; name each art task's concept sheet once chosen. M3 world.md, story.md, rewards.md, difficulty.md, sound.md, speed.md. M4 review.md, tests.md.

No subagents were available in Phase 2, so one agent completed T1–T6 in sequence.

## Known faults after Phase 2

- Phase 2 is gray. The final art is not started.
- The combined 30-second evening and other short shifts can still be won by buying many vehicles; their cash ends lower. Buying everything goes broke in the full evening.
- A fixed Noodle Hall route at $2 won 8 of 20 combined short evenings. Milestone 3 requires no fixed pattern above 4 of 20.
- Some short bookmarks are harder than the full evening, especially levels 1, 4 and 5.
- Features such as the title screen, full saving interface and final presentation remain for later phases.

- The full evening can end with a few thousand dollars for adaptive play. An adaptive company with a large reserve can still cut festival fares and win, though it loses much of its cash.
- On one TakeTurn run of combined level 98, seed 1, the new player won and the good player lost.
- The first independent review by three fresh subagents failed: one would play again, two would not.

## Next step

After the second set of three fresh players, route and garage orders, later investments, consent-based lending and clearer festival, status and loss messages were added. A gray title-to-end path with saving and practice shifts was also added. See the latest FUN.md and LOG.md entries.

After three fresh players reviewed the gray build, one would play again and two would not. Phase 2 was revised as described at the top of DESIGN.md: the evening is 16 minutes, with announced group outings, paired closings, and Sorel discounts followed by recharging. The opening remains the same.

Stop at the Phase 2 gate. A new review by three fresh subagents is still required. Phase 3 has not started.

## Review received during Phase 2

A separate review of the plan found six issues. Pitch A was kept.

1. **Laziest win:** build a permanent network covering homes and the busiest venues, link garages, and cut every fare to $2 at the festival. Added to F09, tests/rules.test.ts and tools/network.mjs. Sorel answers $2 with $1, and festival wages are higher.
2. **Fixed Sorel fares:** Sorel prices now change visibly by place and time.
3. **Few decisions after 11:00 and an easy festival reversal:** added late shows and directed most festival departures at 22:00 to Station.
4. **Drivers differed only by seats:** added favorite venues, four driver habits, individual familiarity and rest.
5. **P19 only used a bookmark:** P19 now requires the market moment in normal full evenings.
6. **DESIGN.md contradictions:** unified the Night Market and Club positions, Sorel colors, and street marks.

Details are in DESIGN.md and LOG.md.

## Faults found in the Phase 2 revision

- Following advice lost some short shifts on levels 1, 2, 5 and 98; the full evening and levels 3 and 4 were won on all eight seeds.
- Four opening taxis still won 2/8 offline runs on level 4. A player that buys everything while also rerouting and changing fares still wins some short shifts.
- Fun sign 1 failed on levels 90 and 92.
