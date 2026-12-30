# Wen's Cabs — Log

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
