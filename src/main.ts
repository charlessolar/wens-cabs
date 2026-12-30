import "./screens/style.css";
import { startGame, stepGame, applyAction, publicState, STEP, COSTS, FARES, NIGHT, type Action, type Game } from "./rules/game";
import { createView } from "./draw/view";
import { sound, unlockAudio } from "./sound/audio";
import { recordTape, holdKeys } from "./taketurn-helpers.js";

let game: Game = startGame(1);
const keys = holdKeys({});
let selectedCar = 0;
let selectedPlace = 0;
let routeStart = -1;
let mode: "route" | "buy" = "route";
let preferredFare = 4;
let wDown = false;
let combined = false;
let notice = "";
let noticeUntil = 0;
let previousHonk = -10;
let previousOver = false;

const tape = recordTape({
  version: "1",
  stepsPerSecond: 20,
  start: (seed: number) => {
    game = startGame(seed);
    selectedCar = 0; selectedPlace = 0; routeStart = -1; mode = "route";
    preferredFare = 4; wDown = false; combined = false; notice = "";
    previousHonk = -10; previousOver = false;
  },
  input: (name: string, ...args: unknown[]) => {
    applyAction(game, { type: name, ...(args[0] as object) } as Action);
  },
  step: () => stepGame(game),
  state: () => publicState(game),
});

const root = document.querySelector<HTMLDivElement>("#app")!;
root.innerHTML = `
  <div class="top"><h1>Wen's Cabs</h1><div id="stats"></div><div id="goal"></div></div>
  <div id="ending" hidden><h2></h2><p></p><button id="again">Play again (Enter)</button></div>
  <div class="bottom">
    <div id="message"></div>
    <div class="controls">
      <button data-key="q">Q · Draw route</button>
      <button data-key="w">W · Fare</button>
      <button data-buy="taxi">Taxi $${COSTS.taxi}</button>
      <button data-buy="van">Van $${COSTS.van}</button>
      <button data-buy="garage">Garage $${COSTS.garage}</button>
      <button data-key="r">R · Park / resume</button>
      <button data-key=" ">Space · Send free cars</button>
    </div>
    <div id="selection"></div>
  </div>`;
const view = createView(root);
const el = (id: string) => document.getElementById(id)!;

function tell(text: string) {
  notice = text;
  noticeUntil = performance.now() + 1800;
}
function submit(action: Action) {
  if (game.over) return { ok: false, message: "The night is over. Press Enter to play again." };
  if (tape.state().control === "tape") return { ok: false, message: "A recording is playing." };
  // Validate against a copy; the recorded action itself is applied at the next fixed step.
  const copy = structuredClone(game);
  for (const p of pending) applyAction(copy, p);
  if (!applyAction(copy, action)) {
    tell(copy.message);
    return { ok: false, message: copy.message };
  }
  pending.push(action);
  const { type, ...args } = action;
  tape.act(type, args);
  sound("move");
  return { ok: true, message: copy.message };
}
let pending: Action[] = [];

const nextFare = (f: number) => FARES[(FARES.indexOf(f) + 1) % FARES.length];
function choosePlace(place: number) {
  selectedPlace = place;
  if (mode === "buy") return;
  if (routeStart < 0) { routeStart = place; return; }
  if (routeStart === place) { routeStart = -1; return; }
  submit({ type: "route", from: routeStart, to: place, fare: preferredFare, car: selectedCar });
  if (wDown) combined = true;
  routeStart = -1;
}
function buy(kind: string) {
  submit({ type: "buy", kind, place: selectedPlace });
  mode = "route";
}
function selectedRouteIds() {
  const cars = game.cars.filter((c) => c.owner === "wen" && (selectedCar === 0 || c.id === selectedCar));
  return [...new Set(cars.map((c) => c.route).filter((r) => r >= 0))];
}
function cycleFare() {
  const ids = selectedRouteIds();
  const current = game.routes.find((r) => r.id === ids[0])?.fare ?? preferredFare;
  preferredFare = nextFare(current);
  for (const id of ids) submit({ type: "fare", route: id, fare: preferredFare });
  if (!ids.length) tell("New routes will charge $" + preferredFare + " per rider.");
}
function dispatch() {
  const places = game.places.slice(1);
  const place = hover >= 0 ? hover : selectedPlace !== 0 ? selectedPlace :
    [...places].sort((a, b) => b.queue.reduce((s, p) => s + p.size, 0) - a.queue.reduce((s, p) => s + p.size, 0))[0].id;
  submit({ type: "dispatch", place });
}
let hover = -1;
let dragStart = -1;

window.addEventListener("keydown", (e) => {
  void unlockAudio();
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if ([" ", "tab", "enter"].includes(key)) e.preventDefault();
  if (key === "enter" && (game.over || e.shiftKey)) {
    pending = [];
    tape.reset({ seed: e.shiftKey ? (game.seed + 1) >>> 0 : game.seed });
    return;
  }
  if (game.over) return;
  if (key === "q") {
    mode = "route"; routeStart = -1;
    if (wDown) {
      const current = game.routes.find((r) => r.id === selectedRouteIds()[0])?.fare ?? preferredFare;
      preferredFare = nextFare(combined ? preferredFare : current);
      combined = true;
    }
    return;
  }
  if (key === "w") { wDown = true; combined = false; return; }
  if (key === "e") { mode = "buy"; routeStart = -1; tell("Buy: 1 taxi ($55), 2 van ($85), 3 garage ($130) at " + game.places[selectedPlace].name + "."); return; }
  if (key === "r") { submit({ type: "park", car: selectedCar }); return; }
  if (key === " ") { dispatch(); return; }
  if (key === "escape") { mode = "route"; routeStart = -1; selectedCar = 0; return; }
  if (key === "tab") {
    const ids = [0, ...game.cars.filter((c) => c.owner === "wen").map((c) => c.id)];
    selectedCar = ids[(ids.indexOf(selectedCar) + 1) % ids.length];
    if (selectedCar) {
      const c = game.cars.find((c) => c.id === selectedCar);
      preferredFare = game.routes.find((r) => r.id === c?.route)?.fare ?? preferredFare;
    }
    return;
  }
  if (/^[1-4]$/.test(key)) {
    const n = Number(key);
    if (mode === "buy") {
      if (n <= 3) buy(["taxi", "van", "garage"][n - 1]);
    } else choosePlace(n - 1);
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key.toLowerCase() === "w" && wDown) {
    if (!combined && !game.over) cycleFare();
    wDown = false; combined = false;
  }
});
window.addEventListener("blur", () => { wDown = false; combined = false; });

view.canvas.addEventListener("pointerdown", (e) => {
  void unlockAudio();
  const p = view.pick(e.clientX, e.clientY, game);
  if (p < 0) return;
  if (e.button === 2 || mode === "buy") { selectedPlace = p; return; }
  dragStart = p;
  choosePlace(p);
});
view.canvas.addEventListener("pointerup", (e) => {
  const p = view.pick(e.clientX, e.clientY, game);
  if (dragStart >= 0 && p >= 0 && p !== dragStart && routeStart === dragStart) choosePlace(p);
  dragStart = -1;
});
view.canvas.addEventListener("pointermove", (e) => { hover = view.pick(e.clientX, e.clientY, game); });
view.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
root.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  void unlockAudio();
  if (b.dataset.buy) buy(b.dataset.buy);
  if (b.dataset.key === "q") { mode = "route"; routeStart = -1; }
  if (b.dataset.key === "w") cycleFare();
  if (b.dataset.key === "r") submit({ type: "park", car: selectedCar });
  if (b.dataset.key === " ") dispatch();
  b.blur();
});
el("again").addEventListener("click", () => { pending = []; tape.reset({ seed: game.seed }); });

if (import.meta.env.DEV) {
  const { connectTakeTurn } = await import("./taketurn-endpoint.js");
  const num = (d: number, minimum = 0, maximum = 3) => ({ type: "integer", default: d, minimum, maximum });
  connectTakeTurn({
    name: "Wen's Cabs",
    version: "1",
    state: tape.state,
    letGo: keys.letGo,
    staysAwake: true,
    about: {
      time: "Seconds into this 30-second night",
      seed: "Seed deciding venue schedules and riders",
      cash: { about: "Dollars. Drivers are paid every 5 seconds; below zero loses", low: 20, show: true },
      carried: "Riders delivered by Wen's Cabs",
      rivalCarried: "Riders delivered by Sorel's cheap two-seat driverless cars",
      groupsCarried: "Riders delivered by Wen as members of groups of 3 or more",
      goal: "Deliver at least 30 riders, including 8 in groups, and more riders than Sorel",
      income: "Total fares collected",
      wages: "Total wages and garage rent paid",
      places: "Places 0 Apartments, 1 Night Market, 2 Club, 3 Noodle Bar. Dark venues release groups going home",
      routes: "Two-way routes between places, with a fare per rider",
      cars: "Wen's human-driven taxis (4 seats) and vans (6 seats)",
      sorel: "Sorel driverless cars; fare $2, only 1 or 2 riders",
      player: "Position of Wen's first taxi",
      message: "Latest event or action",
      over: "The night has ended",
      won: "Wen's Cabs won",
      killedBy: "Reason for losing, or null",
      step: "Fixed simulation step, 20 per second",
    },
    actions: {
      route: {
        about: "Q: draw a two-way route. car 0 assigns the whole fleet; fare is 2, 4 or 6",
        args: { start: num(0), end: num(1), fare: { type: "integer", default: 4, enum: [2, 4, 6] }, car: num(0, 0, 10000) },
        example: { start: 0, end: 1, fare: 4, car: 0 },
        run: (a: any) => submit({ type: "route", from: a.start, to: a.end, fare: a.fare, car: a.car }),
      },
      fare: {
        about: "W: set a route's fare per rider to 2, 4 or 6. route 0 changes every route",
        args: { route: num(0, 0, 10000), fare: { type: "integer", default: 2, enum: [2, 4, 6] } },
        example: { route: 0, fare: 2 },
        run: (a: any) => submit({ type: "fare", route: a.route, fare: a.fare }),
      },
      buy: {
        about: "E: buy a taxi ($55), van ($85), or garage ($130)",
        args: { kind: { type: "string", default: "van", enum: ["taxi", "van", "garage"] }, place: num(0) },
        run: (a: any) => submit({ type: "buy", kind: a.kind, place: a.place }),
      },
      park: {
        about: "R: park or resume a car; 0 means the whole fleet",
        args: { car: num(0, 0, 10000) },
        example: { car: 0 },
        run: (a: any) => submit({ type: "park", car: a.car }),
      },
      dispatch: {
        about: "Space: send free cars to a place",
        args: { place: num(1) },
        example: { place: 1 },
        run: (a: any) => submit({ type: "dispatch", place: a.place }),
      },
    },
    tools: {
      ...tape.tools,
      reset: {
        ...tape.tools.reset,
        run: (a: any) => { pending = []; return tape.reset(a); },
      },
      play_tape: {
        ...tape.tools.play_tape,
        run: (a: any) => { pending = []; return tape.tools.play_tape.run(a); },
      },
    },
  });
}

let last = performance.now();
let accumulator = 0;
function frame(now: number) {
  accumulator += Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  while (accumulator >= STEP) {
    tape.tick();
    accumulator -= STEP;
    pending = [];
  }
  const s = publicState(game);
  el("stats").textContent = "$" + game.cash + "   ·   Wen " + game.carried + "   vs   Sorel " + game.rivalCarried +
    "   ·   " + Math.ceil(NIGHT - game.time) + "s";
  el("goal").textContent = "Deliver 30+ riders and beat Sorel · Groups delivered: " + game.groupsCarried + "/8 · Silver Sorel cars: $2, 2 seats";
  el("message").textContent = performance.now() < noticeUntil ? notice : game.message;
  const c = game.cars.find((c) => c.id === selectedCar);
  el("selection").textContent =
    (c ? "Selected: " + c.kind + " #" + c.id : "Selected: whole fleet") +
    " · Tab: change selection · " + (routeStart >= 0 ? "Route starts at " + game.places[routeStart].name + " · " : "") +
    "New route fare $" + preferredFare + " · Hold W and press Q to change fare while drawing · E, then 1/2/3: buy";
  el("ending").hidden = !game.over;
  if (game.over) {
    el("ending").querySelector("h2")!.textContent = game.won ? "Wen's Cabs wins the night!" : "Wen's Cabs loses the night";
    el("ending").querySelector("p")!.textContent = game.won ?
      "You carried " + game.carried + " riders; Sorel carried " + game.rivalCarried + "." :
      (game.killedBy ?? "");
  }
  if (game.lastHonk !== previousHonk) { sound("honk"); previousHonk = game.lastHonk; }
  if (game.over && !previousOver && game.won) sound("win");
  previousOver = s.over;
  view.render(game, selectedCar, routeStart);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
