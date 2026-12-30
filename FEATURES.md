# TakeTurn features for Wen's Cabs

## 1. Plain clips of the city
- Command: `taketurn-host export N --plain --preset x`
- Viewer sees: Only the game, as venue signs go dark, groups gather, and full orange vans leave warm-white two-seat Sorel cars with deep-blue bands behind.
- Game needs: Fixed steps, one seed, reset, and a tape containing every player and script input. Wen's Cabs provides these at 20 steps per second. Export needs ffmpeg and Chrome.
- Verified: Attempt 5, seed 906751374.

## 2. Play unseen venue schedules
- Command: `taketurn-host run taketurn/script.py --seed 906751373 --keep-trying --times 2 --wait`
- Viewer sees: The same routing and purchasing rules on consecutive nights with different closing times and passenger demand, followed by each win or loss.
- Game needs: Reset that accepts a seed, and all randomness derived from that seed. The script reads visible venue lights, waiting riders and cash.
- Verified: Seed 906751373 won at 20.75 s; seed 906751374 won at 15.4 s. **2 wins, 0 losses.**

## 3. Compare two strategies
- Command: `taketurn-host run taketurn/script.py taketurn/losing.py --seeds 1-5 --wait`
- Viewer sees: A table and totals comparing a fleet that follows groups and buys vans with a fleet that serves the wrong route and parks, on the same nights.
- Game needs: Repeatable seeds, routes and purchases exposed as actions, and an explicit win or loss with a reason.
- Related check: Both scripts played seed 2 separately; script.py won and losing.py lost.

## Action timing, priority and space
The routing rule runs first and changes routes once a second, leaving riders already aboard on their way to their destination. The purchasing rule decides every three seconds and keeps $30 for wages. Spatial choices use distance and the demand shown at each venue; Sorel takes nearby single riders when its fare is cheaper.
