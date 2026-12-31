# Wen's Cabs

Run a human taxi company against Sorel's cheap driverless cars. Visitors arrive separately; when the venue signs go dark, they leave together. Your vans can carry those groups home.

## Play

Play it online at [Wen's Cabs on GitHub Pages](https://charlessolar.github.io/wens-cabs/).

Double-click **play.html** and open it in a modern browser with WebGL. It is a single file and works offline. The same file is available as **docs/index.html**.

The title screen starts the full 16-minute evening, continues a saved game, or starts a short practice shift. To win the full evening, carry more festival riders than Sorel, keep paying your drivers, and take Bao's crew home. The festival score starts at 0–0 at 13:00; earlier rides earn money. F switches between normal and double speed.

## Controls

| Control | Action |
|---|---|
| C, or click a route, garage or driver | Select the cars to command |
| Q, then two numbered places, or drag between places | Draw a two-way route |
| W, then 1, 2 or 3 | Set the fare to $2, $4 or $6 per rider |
| Hold W while drawing a route | Set a fare while drawing; press Q again to change that draft fare |
| E | Buy vehicles and garages, upgrade selected cars, and invest |
| R | Park or resume selected cars; parked drivers rest and cost less |
| Space, then a place | Send free cars to a pickup place |
| P | Pause, change settings, or save and return to the title |
| F | Change speed |
| Esc | Cancel the current selection of places |
| Enter at the end | Retry the same night; Shift+Enter starts another night |

Orange cars belong to Wen. White cars with cobalt bands are Sorel's driverless cars. Keep enough cash for wages.

## The evening

- **Start:** take riders from Apartments to lit venues and bring groups home when signs go dark. A taxi seats 4; a van seats 6.
- **3:00:** upgrade cars. Select whole routes or garages, let them follow crowds, or plan their next move.
- **3:40:** build garages for more cars.
- **6:00:** sponsor a venue's neon or build a garage workshop.
- **7:00:** the canal bridges open the way to Station and Theater.
- **9:00:** link garages. Only cars you allow to be lent will help another garage.
- **11:00:** Sorel brings bigger cars. Big vans seat 8. Hosting the festival brings visitors who prefer Wen.
- **13:00:** festival scoring starts from zero. At 14:00, most festival crowds move to two announced venues.
- **15:00:** Festival Square closes. At 15:40, Bao asks for a ride home. The evening ends at 16:00.

The game saves progress, settings and your best rider count in the browser. Saves stay in that browser and may differ between copies or locations of the game.

## Development

With the project's existing dependencies installed:

- npm run dev: development server at http://localhost:5176.
- npm run check: TypeScript, tests, coverage and a production build.
- npm run package: rebuild play.html and docs/index.html.
- node tools/controls.mjs: browser checks on the development server. In PowerShell, set $env:WENS_PLAY="1" to check play.html directly from disk. Set $env:WENS_GPU="1" to use the computer's graphics instead of software rendering.

## Watch TakeTurn play

Start npm run dev. Use the existing TakeTurn installation; this project uses port 47900.

~~~powershell
$env:TAKETURN_PORT = "47900"
taketurn-host run taketurn/script.py --level 3 --seed 1 --wait
taketurn-host run taketurn/script.py taketurn/losing.py --level 3 --seeds 1-5 --wait
~~~

Level 0 is the full evening. Levels 1–5 are short practice situations. taketurn/person.py and taketurn/screen.py are slower players. Edit taketurn/players.py and run python taketurn/make_players.py to regenerate the standalone scripts.

See CODE.md for the code map, UX.md for the player's journey, ART.md for the visual rules, and LOG.md and FUN.md for development results. The playable game is online at [Wen's Cabs on GitHub Pages](https://charlessolar.github.io/wens-cabs/).
