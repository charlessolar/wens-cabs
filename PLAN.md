# PLAN — Wen's Cabs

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
| T1. Shared types, data, bookmarks, CODE.md | Coordinator | brief.md, team.md | src/rules/types.ts, src/data/, taketurn.json, CODE.md | — | Open | Check passes; TakeTurn still connects; levels load |
| T2. Mechanic room A: routes and groups; 3 rules variants | Subagent A | rules.md, choices.md | src/rules/riders.ts, src/rules/venues.ts, tests/riders.test.ts, taketurn/room-a.py | T1 | Open | P02, P04, P05, P18; three players compared |
| T3. Mechanic room B: vehicles versus wages; 3 rules variants | Subagent B | genre-tycoon.md, genre-simulation.md, rewards.md | src/rules/fleet.ts, src/rules/economy.ts, tests/economy.test.ts, taketurn/room-b.py | T1 | Open | P07, P08, P11, G01; three players compared |
| T4. Gray controls, then fun.py and player scripts | Subagent C | controls.md, tests.md | src/main.ts, src/draw/, src/screens/, taketurn/fun.py, taketurn/players.py | T1 | Open | Real-key run of P05–P10; F08 rejects dull and random versions |
| T5. Combine mechanics; rough Sorel and later promises | Subagent A | rules.md, enemies.md, shape.md | src/rules/, tests/ | T2, T3 | Open | Combined fun signs improve; win and loss; P13, rough P14–P15 |
| T6. Live play, losing/slow/screen scripts, soaks, climbing | Coordinator | tests.md, feedback.md | taketurn/script.py, taketurn/first.py, taketurn/person.py, taketurn/screen.py, FUN.md | T4, T5 | Open | Phase 2 gate passes |

T2, T3 and T4 run at the same time in separate worktrees and ports. T3 uses a fixed rider supply from the T1 interface until T5. T4 owns the shared scripts; A and B keep their own test scripts.

Sprint 1.2: write UX.md, connect all screens in gray (experience.md, screen.md, controls.md), and write taketurn/casual.py. Done when E03 and available parts of E05 pass, and all M1 tests are rerun.

Later chapters: M2 art.md, style.md, models.md, threejs.md, animation.md, feedback.md, music.md; name each art task's concept sheet once chosen. M3 world.md, story.md, rewards.md, difficulty.md, sound.md, speed.md. M4 review.md, tests.md.

## Known faults

- Rough build ends after 30 seconds or 30 delivered riders. No garage sharing, second home, festival or saves yet.
- Default orders move the whole fleet; cars cut across buildings; Sorel does not reliably follow the player's routes.
- Unproven balance: initial numbers need Phase 2 tuning. The review in DESIGN.md lists lazy strategies and added tests.

## Next step

Phase 2: read rewards.md and controls.md, then do T1.
