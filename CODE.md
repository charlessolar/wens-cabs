
# Wen's Cabs — code map

- src/data/city.ts: places, vehicles, timetable, drivers and levels.
- src/rules/types.ts, riders.ts, economy.ts, events.ts, game.ts: deterministic rules, 20 steps per second.
- src/rules/save.ts: saved state.
- src/main.ts: input, loop, input tape and TakeTurn connection.
- src/draw/view.ts, src/draw/city-view.ts and src/screens/: 3D ceramic city and interface.
- src/sound/audio.ts: synthesized music, effects and saved audio settings.
- tools/package.mjs: builds the single-file play.html and docs/index.html.
- taketurn/players.py and taketurn/make_players.py: shared player logic; run python taketurn/make_players.py to regenerate standalone TakeTurn scripts.
- taketurn/first.py: the first plan; regeneration keeps its fixed $6 fare rule and copies everything else from script.py.
- taketurn/fun.py: reads .taketurn and runs simulated players.
- tools/: rules-only bridge, moment comparisons, fixed-network player and genre proofs. These need Node 22.6 or newer; tested with Node 24.
- tests/: Vitest rule tests.

Levels: 0 full evening; 1–5 short bookmarks; 90, 92, 93 route variants; 91, 94, 95 fleet variants; 96 dull control; 97 hidden-luck control; 98 combined short evening.

Development server: http://localhost:5176. In development, ?bookmark=3 opens a later bookmark. tools/playtest.mjs compares advice, four opening taxis, buying everything and permanent networks. Use TAKETURN_PORT=47900 for a separate TakeTurn host.
