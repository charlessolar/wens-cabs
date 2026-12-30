import "./screens/style.css";
import { startGame, stepGame, applyAction, publicState, advice, STEP, FARES, type Action, type Game } from "./rules/game";
import { LEVELS, RULES, VEHICLES, driverProfile, type BuyKind } from "./data/city";
import { createView } from "./draw/view";
import { sound, unlockAudio } from "./sound/audio";
import { recordTape, holdKeys } from "./taketurn-helpers.js";
import { saveGame, loadGame } from "./rules/save";

const automated = new URLSearchParams(location.search).has("taketurn");
let game: Game = startGame(1, automated ? 1 : 0);
const keys = holdKeys({});
let selected: number[] = [];
let selectedRoute = -1;
let selectedPlace = 0;
let hover = -1;
let cursor = -1;
let routeStart = -1;
let mode: "route" | "buy" | "dispatch" | "none" = "route";
let draftFare: number | undefined;
let wDown = false;
let combined = false;
let garageStart = -1;
let notice = "";
let noticeUntil = 0;
let previousHonk = -10;
let previousOver = false;
let paused = false;
let waitingForStart = !automated;
let speed = 1;
let pending: Action[] = [];
const labels = new Map<string, string>();

const CONTROLS = [
  { id: "route", code: "KeyQ", label: "Q", name: "Draw route" },
  { id: "fare", code: "KeyW", label: "W", name: "Set fare" },
  { id: "buy", code: "KeyE", label: "E", name: "Buy" },
  { id: "park", code: "KeyR", label: "R", name: "Park / resume" },
  { id: "dispatch", code: "Space", label: "Space", name: "Send free cars" },
  { id: "pause", code: "KeyP", label: "P", name: "Pause" },
  { id: "speed", code: "KeyF", label: "F", name: "Speed" },
  { id: "next", code: "KeyC", label: "C", name: "Next car" },
] as const;

function clearControls() {
  selected = game.cars.filter((c) => c.owner === "wen").slice(0, 1).map((c) => c.id);
  selectedRoute = -1; selectedPlace = 0; hover = -1; cursor = -1; routeStart = -1;
  mode = "route"; draftFare = undefined; wDown = false; combined = false; garageStart = -1;
  notice = ""; noticeUntil = 0; previousHonk = -10; previousOver = false;
  pending = []; paused = false; speed = 1; dragStart = -1; labels.clear();
  keys.letGo();
}
let dragStart = -1;

const tape = recordTape({
  version: "2",
  stepsPerSecond: 20,
  levels: true,
  start: (seed: number, level: number) => {
    game = startGame(seed, level);
    clearControls();
    waitingForStart = false;
  },
  input: (name: string, ...args: unknown[]) => {
    if (name === "restore") {
      const restored = loadGame(String(args[0]));
      if (restored) game = restored;
      return;
    }
    applyAction(game, { type: name, ...(args[0] as object) } as Action);
  },
  step: () => stepGame(game),
  state: () => publicState(game),
});
if (!automated) {
  game = startGame(1, 0);
  clearControls();
  waitingForStart = true;
}

const root = document.querySelector<HTMLDivElement>("#app")!;
root.innerHTML = `
  <div class="top"><h1>Wen's Cabs</h1><div id="stats"></div><div id="goal"></div><div id="economy"></div><div id="advice"></div></div>
  <div id="ending" hidden><h2></h2><p id="endtext"></p><p id="records"></p><button id="again">Retry this night (Enter)</button><button id="newnight">New night (Shift+Enter)</button></div>
  <div class="bottom">
    <div id="message"></div>
    <div id="fleet"></div>
    <div id="tray" hidden></div>
    <div class="controls">${CONTROLS.filter((c) => ["route","fare","buy","park","dispatch"].includes(c.id)).map((c) =>
      '<button data-control="' + c.id + '"><b>' + c.label + '</b> · ' + c.name + '</button>').join("")}</div>
    <div id="selection"></div>
  </div>`;
const view = createView(root);
const el = (id: string) => document.getElementById(id)!;

function tell(text: string) { notice = text; noticeUntil = performance.now() + 2200; }

function submit(action: Action) {
  if (game.over) return { ok: false, message: "The night is over. Press Enter to play again." };
  if (tape.state().control === "tape") return { ok: false, message: "A recording is playing." };
  const copy = structuredClone(game);
  for (const p of pending) applyAction(copy, p);
  if (!applyAction(copy, action)) {
    tell(copy.message);
    return { ok: false, message: copy.message };
  }
  pending.push(action);
  const { type, ...args } = action;
  tape.act(type, args);
  waitingForStart = false;
  sound("move");
  return { ok: true, message: copy.message };
}

const nextFare = (f: number) => FARES[(FARES.indexOf(f) + 1) % FARES.length];
function currentRoute() {
  const direct = game.routes.find((r) => r.id === selectedRoute);
  if (direct) return direct;
  const c = game.cars.find((c) => selected.includes(c.id));
  return game.routes.find((r) => r.id === c?.route);
}
function selectCar(id: number) { selected = [id]; selectedRoute = -1; }
function selectionAction() {
  const ids = selected.filter((id) => game.cars.some((c) => c.id === id && c.owner === "wen"));
  if (!ids.length) {
    const first = game.cars.find((c) => c.owner === "wen");
    if (first) ids.push(first.id);
  }
  if (ids.length === 1) return { car: ids[0] };
  return { car: ids[0], cars: [...ids] };
}

function cycleFare() {
  const r = currentRoute();
  if (!r) { tell("Draw a route before setting its fare."); return; }
  // Predict the fare after pending changes so two quick presses cycle twice.
  let fare = r.fare;
  for (const p of pending) if (p.type === "fare" && p.route === r.id) fare = p.fare;
  submit({ type: "fare", route: r.id, fare: nextFare(fare) });
}
function beginDraftFare() {
  if (!combined) {
    draftFare = nextFare(4);
    combined = true;
  }
}
function choosePlace(place: number) {
  if (place < 0 || !game.places[place]?.open) return;
  selectedPlace = place;
  if (mode === "dispatch") { submit({ type: "dispatch", place }); mode = "route"; return; }
  if (mode === "buy") return;
  if (mode === "none") { mode = "route"; }
  if (routeStart < 0) { routeStart = place; return; }
  if (routeStart === place) { tell("Choose a different place to finish the route."); return; }
  if (wDown) beginDraftFare();
  const action: Action = { type: "route", from: routeStart, to: place, ...selectionAction() };
  if (draftFare !== undefined) action.fare = draftFare;
  const result = submit(action);
  if (result.ok) {
    const existing = game.routes.find((r) => (r.from === place && r.to === routeStart) || (r.to === place && r.from === routeStart));
    selectedRoute = existing?.id ?? -1;
  }
  routeStart = -1;
  draftFare = undefined;
}
function chooseGarage(place: number) {
  if (garageStart < 0) { garageStart = place; tell("Choose another garage to link or unlink."); return; }
  submit({ type: "link", from: garageStart, to: place });
  garageStart = -1;
}
function buy(kind: BuyKind) {
  const c = selected[0];
    submit({ type: "buy", kind, place: selectedPlace, ...(c ? { car: c } : {}) });
  mode = "route";
}
function park() {
  const s = selectionAction();
  if (s.car) submit({ type: "park", ...s });
}
function dispatch() {
  const place = hover >= 0 ? hover : cursor >= 0 ? cursor : selectedPlace;
  if (place >= 0 && game.places[place] && !game.places[place].home) submit({ type: "dispatch", place });
  else { mode = "dispatch"; routeStart = -1; tell("Choose a venue for the free cars."); }
}
function cancel() {
  routeStart = -1; garageStart = -1; draftFare = undefined; cursor = -1;
  if (wDown) combined = true;
  mode = "none";
}
function restart(newNight = false) {
  const seed = newNight ? ((game.seed + 1) >>> 0) : game.seed;
  const level = game.level;
  keys.letGo();
  tape.reset({ seed, level });
}

function toggle(id: string) {
  if (id === "route") {
    if (wDown) {
      if (combined) draftFare = nextFare(draftFare ?? 4);
      else { mode = "route"; beginDraftFare(); }
      mode = "route";
    } else {
      mode = "route"; routeStart = -1; garageStart = -1; draftFare = undefined;
      cursor = selectedPlace;
    }
  } else if (id === "fare") cycleFare();
  else if (id === "buy") {
    if (mode === "buy") mode = "route";
    else { mode = "buy"; if (hover >= 0) selectedPlace = hover; routeStart = -1; }
  } else if (id === "park") park();
  else if (id === "dispatch") dispatch();
  else if (id === "pause") { paused = !paused; if (paused) storeSave(); }
  else if (id === "speed") speed = speed === 1 ? 2 : 1;
  else if (id === "next") {
    const fleet = game.cars.filter((c) => c.owner === "wen");
    const i = fleet.findIndex((c) => c.id === selected[0]);
    selectCar(fleet[(i + 1) % fleet.length].id);
  }
}

window.addEventListener("keydown", (e) => {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  void unlockAudio();
  const control = CONTROLS.find((c) => c.code === e.code);
  const used = control || ["Escape","Enter","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","NumpadEnter"].includes(e.code) || /^Digit[1-7]$/.test(e.code);
  if (used) e.preventDefault();
  if (e.repeat) return;
  if (control && control.code !== 'Space' && e.key.length === 1) labels.set(control.code, e.key.toUpperCase());
  if (e.code === "Enter" || e.code === "NumpadEnter") {
    if (game.over) { restart(e.shiftKey); return; }
    if (e.shiftKey) { restart(true); return; }
    if (mode === "route") choosePlace(cursor >= 0 ? cursor : selectedPlace);
    return;
  }
  if (game.over) return;
  if (e.code === "Escape") { cancel(); return; }
  if (control) {
    if (control.id === "fare") {
      wDown = true; combined = false;
      if (mode === "route" && routeStart >= 0) beginDraftFare();
      return;
    }
    toggle(control.id);
    return;
  }
  if (e.code.startsWith("Arrow")) {
    const open = game.places.filter((p) => p.open);
    const from = game.places[cursor >= 0 ? cursor : selectedPlace] ?? open[0];
    const dx = e.code === "ArrowRight" ? 1 : e.code === "ArrowLeft" ? -1 : 0;
    const dz = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : 0;
    const candidates = open.filter((p) => {
      const x = p.x - from.x, z = p.z - from.z;
      return x * dx + z * dz > 0;
    }).sort((a, b) => {
      const score = (p: typeof a) => {
        const x = p.x - from.x, z = p.z - from.z;
        return Math.abs(x * dx + z * dz) + 2 * Math.abs(x * dz - z * dx);
      };
      return score(a) - score(b);
    });
    cursor = candidates[0]?.id ?? from.id;
    return;
  }
  const digit = /^Digit([1-7])$/.exec(e.code);
  if (digit) {
    const n = Number(digit[1]);
    if (mode === "buy") {
      const kind = (["taxi","van","garage","bigvan"] as BuyKind[])[n - 1];
      if (kind && n <= 4) buy(kind);
    } else choosePlace(n - 1);
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "KeyW" && wDown) {
    if (!combined && !game.over) cycleFare();
    wDown = false; combined = false;
    // A draft fare remains visible until the route is committed.
  }
});
function releaseKeys() {
  wDown = false; combined = false; draftFare = undefined;
  dragStart = -1;
  keys.letGo();
}
window.addEventListener("blur", releaseKeys);

let pointerHadRoute = false;
view.canvas.addEventListener("pointerdown", (e) => {
  void unlockAudio();
  if (e.button === 2) { cancel(); return; }
  if (e.button !== 0) return;
  const garage = view.pickLabel(e.clientX, e.clientY, "garage");
  const car = view.pickLabel(e.clientX, e.clientY, "car");
  const route = view.pickLabel(e.clientX, e.clientY, "route");
  const p = view.pick(e.clientX, e.clientY, game);
  if (garage >= 0 && mode !== "dispatch") {
    if (routeStart >= 0 && garageStart < 0) { choosePlace(garage); return; }
    if (e.altKey || garageStart >= 0) chooseGarage(garage);
    else {
      // First click selects the garage fleet; dragging to another garage links them.
      selected = game.cars.filter((c) => c.owner === "wen" && c.garage === garage).map((c) => c.id);
      selectedRoute = -1; selectedPlace = garage; garageDrag = garage;
    }
    return;
  }
  if (car >= 0 && routeStart < 0 && mode !== "dispatch" && mode !== "buy") {
    const c = game.cars.find((c) => c.id === car);
    if (c?.owner === "wen") { selectCar(car); return; }
  }
  if (route >= 0 && routeStart < 0 && mode !== "dispatch") {
    selectedRoute = route;
    selected = game.cars.filter((c) => c.owner === "wen" && c.route === route).map((c) => c.id);
    return;
  }
  if (p < 0) return;
  if (mode === "buy") { selectedPlace = p; return; }
  dragStart = p;
  pointerHadRoute = routeStart >= 0;
  choosePlace(p);
});
let garageDrag = -1;
view.canvas.addEventListener("pointerup", (e) => {
  if (garageDrag >= 0) {
    const end = view.pickLabel(e.clientX, e.clientY, "garage");
    const fallback = view.pick(e.clientX, e.clientY, game);
    const to = end >= 0 ? end : fallback;
    if (to >= 0 && to !== garageDrag && game.places[to].garage) submit({ type: "link", from: garageDrag, to });
    garageDrag = -1;
  }
  const p = view.pick(e.clientX, e.clientY, game);
  if (!pointerHadRoute && dragStart >= 0 && p >= 0 && p !== dragStart && routeStart === dragStart) choosePlace(p);
  dragStart = -1;
});
view.canvas.addEventListener("pointermove", (e) => { hover = view.pick(e.clientX, e.clientY, game); });
view.canvas.addEventListener("pointerleave", () => { hover = -1; });
view.canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); cancel(); });
view.canvas.addEventListener("wheel", (e) => {
  if (mode === "route" && wDown) {
    e.preventDefault();
    if (!combined) beginDraftFare();
    else draftFare = nextFare(draftFare ?? 4);
  }
}, { passive: false });

function storeSave() {
  if (automated || game.over) return;
  try { localStorage.setItem("wens-cabs-save", saveGame(game)); } catch { /* Saving is optional when storage is unavailable. */ }
}

root.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  void unlockAudio();
  if (b.dataset.control) toggle(b.dataset.control);
  if (b.dataset.buy) buy(b.dataset.buy as BuyKind);
  if (b.dataset.car) selectCar(Number(b.dataset.car));
  if (b.dataset.all !== undefined) { selected = game.cars.filter((c) => c.owner === "wen").map((c) => c.id); selectedRoute = -1; }
  if (b.dataset.sell) { submit({ type: "sell", car: Number(b.dataset.sell) }); mode = "route"; }
  if (b.dataset.keep) submit({ type: "keep", route: Number(b.dataset.keep) });
  if (b.dataset.link !== undefined) {
    const p = selectedPlace;
    if (!game.places[p].garage) tell("Select a garage first.");
    else chooseGarage(p);
  }
  if (b.dataset.draft) {
    draftFare = Number(b.dataset.draft);
  }
  b.blur();
});
el("again").addEventListener("click", () => restart(false));
el("newnight").addEventListener("click", () => restart(true));


if (import.meta.env.DEV) {
  const { connectTakeTurn } = await import("./taketurn-endpoint.js");
  const num = (d: number, minimum = 0, maximum = 6) => ({ type: "integer", default: d, minimum, maximum });
  connectTakeTurn({
    name: "Wen's Cabs",
    version: "2",
    state: tape.state,
    letGo: () => { keys.letGo(); },
    staysAwake: true,
    about: {
      crowd: "Visible crowd tonight: mostly large groups or mostly small parties",
      time: { about: "Seconds since this shift started", losses: false },
      clock: "Time of the evening in seconds",
      seed: "Seed deciding venue schedules and riders",
      level: "Current test bookmark; 0 is the full evening",
      version: "Rules version",
      mode: "Available decisions: routes, fleet, or both",
      rules: "Route and fleet rules used in this shift",
      cash: { about: "Dollars available to buy cars and pay drivers", low: 20, show: true },
      carried: "Riders delivered by Wen",
      rivalCarried: "Riders delivered by Sorel driverless cars",
      groupsCarried: "Riders delivered by Wen in groups of 3 or more",
      festival: "Wen's festival deliveries",
      rivalFestival: "Sorel's festival deliveries",
      goal: "Riders Wen needs; Wen must also beat Sorel",
      remaining: { about: "Seconds left in this shift", losses: false },
      income: "Total fares collected",
      wages: "Total wages and rent paid",
      bill: "Next wage and rent bill",
      billIn: "Seconds until the next bill",
      garageSpaces: "Free garage spaces",
      bottleneck: "What is currently holding the business back",
      progress: "Progress toward the delivery goal, 0 to 1",
      danger: "Visible danger from low cash or Sorel's lead, 0 to 1",
      score: "Lead over Sorel plus cash divided by 20",
      places: "Numbered places. 0 Apartments, 1 Night Market, 2 Noodle Hall, 3 Club, 4 Station, 5 Theater, 6 Festival Square",
      routes: "Two-way routes and their fares per rider",
      cars: "Wen's cars and their human drivers",
      sorel: "Sorel driverless cars and their seat counts",
      sorelTarget: "Place Sorel is following; -1 if none",
      sorelFollowIn: "Seconds until Sorel reaches its announced decision; -1 if none",
      links: "Garages that share cars",
      dispatchIn: "Seconds until free cars can be sent again",
      bao: "Bao's final ride: 0 not yet, 1 waiting for a route, 2 assigned, 3 delivered",
      bestMoments: "Times at least three full vans left the dark Night Market together",
      player: "Position of Wen's first taxi",
      advice: "The advice currently shown on screen, or empty",
      message: "Latest event or action",
      over: "The shift has ended",
      won: "Wen won the shift",
      killedBy: "Reason for losing, or null",
      step: "Fixed simulation step, 20 per second",
    },
    actions: {
      route: {
        about: "Q: draw a two-way route for a car; car 0 assigns the whole fleet",
        args: { start: num(0), end: num(1), fare: { type: "integer", default: 0, minimum: 0, maximum: 6 }, car: num(1, 0, 10000) },
        example: { start: 0, end: 1, fare: 4, car: 1 },
        run: (a: any) => submit({ type: "route", from: a.start, to: a.end, ...(a.fare ? { fare: a.fare } : {}), car: a.car }),
      },
      fare: {
        about: "W: set one route's fare; route 0 changes every route",
        args: { route: num(0, 0, 10000), fare: { type: "integer", default: 4, enum: [2, 4, 6] } },
        run: (a: any) => submit({ type: "fare", route: a.route, fare: a.fare }),
      },
      buy: {
        about: "E: buy a taxi, van, big van or garage",
        args: { kind: { type: "string", default: "taxi", enum: ["taxi", "van", "bigvan", "garage"] }, place: num(0) },
        run: (a: any) => submit({ type: "buy", kind: a.kind, place: a.place }),
      },
      park: {
        about: "R: park or resume a car",
        args: { car: num(1, 0, 10000) },
        run: (a: any) => submit({ type: "park", car: a.car }),
      },
      dispatch: {
        about: "Space: send free cars to a venue",
        args: { place: num(1) },
        run: (a: any) => submit({ type: "dispatch", place: a.place }),
      },
      link: {
        about: "Q between garages: link or unlink them to share cars",
        args: { start: num(0), end: num(3) },
        run: (a: any) => submit({ type: "link", from: a.start, to: a.end }),
      },
      keep: {
        about: "Keep this route's cars or allow lending",
        args: { route: num(0, 0, 10000) },
        run: (a: any) => submit({ type: "keep", route: a.route }),
      },
      sell: {
        about: "Sell an empty car for half its price",
        args: { car: num(1, 0, 10000) },
        run: (a: any) => submit({ type: "sell", car: a.car }),
      },
    },
    tools: {
      ...tape.tools,
      reset: {
        about: tape.tools.reset.about,
        args: { seed: { type: "number", default: 1 }, level: { type: "number", default: 1, minimum: 0, maximum: 98 } },
        run: (a: any) => { pending = []; keys.letGo(); return tape.reset(a); },
      },
      play_tape: {
        ...tape.tools.play_tape,
        run: (a: any) => { pending = []; return tape.tools.play_tape.run(a); },
      },
    },
  });
}

type RecordEntry = { score: number; carried: number; half: number; seed: number };
let best: RecordEntry | null = null;
let halfCarried = 0;
let recorded = false;

function recordEnd() {
  if (recorded) return;
  recorded = true;
  const current: RecordEntry = { score: game.carried - game.rivalCarried, carried: game.carried, half: halfCarried, seed: game.seed };
  const notes: string[] = [];
  if (!best) notes.push("First recorded shift.");
  else {
    notes.push(current.carried > best.carried ? "Most riders delivered yet." : "Best shift: " + best.carried + " riders, seed " + best.seed + ".");
    if (current.half > best.half) notes.push("Better first half than your best shift.");
  }
  if (game.missedGroups) notes.push(game.missedGroups + " riders in groups walked home.");
  el("records").textContent = notes.join(" ");
  if (!best || current.carried > best.carried) best = current;
}

let last = performance.now();
let accumulator = 0;
let lastFleet = "", lastTray = "";
let lastSteps = 0;
function setText(id: string, text: string) {
  const e = el(id);
  if (e.textContent !== text) e.textContent = text;
}
function clockText(t: number) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}

function frame(now: number) {
  accumulator += Math.min(0.25, Math.max(0, (now - last) / 1000)) * (automated ? 1 : speed);
  last = now;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (!automated && (waitingForStart || paused)) {
      // Apply one recorded step when an order is given while paused.
      if (pending.length) {
        // Keep paused orders queued until time resumes.
      }
      break;
    }
    tape.tick();
    pending = [];
  }
  if (game.steps < lastSteps || game.steps === 0) { recorded = false; halfCarried = 0; }
  lastSteps = game.steps;
  if (game.time < game.endAt / 2) halfCarried = game.carried;

  const s = publicState(game);
  const festival = !game.quick && game.clock >= 1140 || game.level === 5;
  setText("stats", "$" + game.cash + "   ·   " + (festival ? "Festival: " : "") + "Wen " +
    (festival ? game.festival : game.carried) + "   vs   Sorel " + (festival ? game.rivalFestival : game.rivalCarried));
  setText("goal", LEVELS[game.level].name + " · " + clockText(game.clock) + " · " +
    (game.quick ? Math.ceil(s.remaining) + "s left · Deliver " + s.goal + "+ riders and beat Sorel" +
      (game.mode === "routes" && game.routeRule !== "dull" ? " · Keep $" + RULES.routeCash : "") :
      festival ? "Carry more festival riders than Sorel" : "Grow your fleet and win the festival") +
    (paused ? " · PAUSED" : speed > 1 ? " · 2×" : ""));
  setText("economy", (game.mode === "routes" ? "Fixed fleet" : "Next wages $" + s.bill + " in " + Math.ceil(s.billIn) + "s") +
    " · Tonight: mostly " + s.crowd + " · " + s.bottleneck +
    (game.featured !== undefined ? " · Late show: " + game.places[game.featured].name + " " + Math.max(0, Math.ceil((game.featuredUntil ?? 0) - game.clock)) + "s" : "") +
    (game.sorelTarget >= 0 && s.sorelFollowIn >= 0 ? " · Sorel is heading to " + game.places[game.sorelTarget].name + " in " + Math.ceil(s.sorelFollowIn) + "s" : ""));
  setText("advice", advice(game).text ? "Advice: " + advice(game).text : "");
  setText("message", performance.now() < noticeUntil ? notice :
    waitingForStart ? "Draw a route with Q to start the evening." : game.message);

  const fleet = game.cars.filter((c) => c.owner === "wen");
  const fleetHtml = fleet.map((c) => '<button data-car="' + c.id + '" class="' + (selected.includes(c.id) ? "chosen" : "") + '">' +
    c.driver + " · " + VEHICLES[c.kind === "van" ? "van" : c.kind === "bigvan" ? "bigvan" : "taxi"].name + (c.parked ? " · parked" : "") + "</button>").join("") +
    '<button data-all>All cars</button>';
  if (fleetHtml !== lastFleet) { el("fleet").innerHTML = fleetHtml; lastFleet = fleetHtml; }

  let tray = "";
  if (mode === "buy") {
    tray = "<b>Buy at " + game.places[selectedPlace].name + "</b>";
    (["taxi","van","garage","bigvan"] as BuyKind[]).forEach((k, i) => {
      const v = VEHICLES[k];
      const locked = game.clock < v.opens;
      tray += '<button data-buy="' + k + '"' + (locked || game.cash < v.price ? ' class="unavailable"' : "") + ">" +
        (i + 1) + " · " + v.name + " $" + v.price + "<br><small>" +
        (locked ? "Opens " + clockText(v.opens) : (v.seats ? v.seats + " seats · " : "") + "$" + v.wage + " wages · $" + (game.cash - v.price) + " left") +
        "</small></button>";
    });
    const c = fleet.find((c) => c.id === selected[0]);
    if (c && c !== fleet[0]) tray += '<button data-sell="' + c.id + '">Sell ' + c.driver + "'s car $" + Math.floor(c.price / 2) + "</button>";
  } else {
    const r = currentRoute();
    if (r && game.clock >= 660) tray += '<button data-keep="' + r.id + '">' + (r.keep ? "Allow lending" : "Keep my cars") + "</button>";
    if (game.clock >= 660 && game.places[selectedPlace].garage) tray += '<button data-link>Link / unlink ' + game.places[selectedPlace].name + " garage</button>";
    if (mode === "route" && (combined || draftFare !== undefined)) {
      tray += "<b>Draft fare</b>" + FARES.map((f) => '<button data-draft="' + f + '" class="' + (draftFare === f ? "chosen" : "") + '">$' + f + "</button>").join("");
    }
  }
  if (tray !== lastTray) { el("tray").innerHTML = tray; lastTray = tray; }
  el("tray").hidden = !tray;

  for (const c of CONTROLS) {
    const b = root.querySelector<HTMLElement>('[data-control="' + c.id + '"]');
    if (b) {
      const key = labels.get(c.code) ?? c.label;
      let text = key;
      if (b.querySelector("b")!.textContent !== text) b.querySelector("b")!.textContent = text;
      if (c.id === "dispatch") {
        text = s.dispatchIn > 0 ? key + " (" + Math.ceil(s.dispatchIn) + "s)" : key;
        if (b.querySelector("b")!.textContent !== text) b.querySelector("b")!.textContent = text;
      }
    }
  }
  const names = fleet.filter((c) => selected.includes(c.id)).map((c) => c.driver);
  const only = selected.length === 1 ? fleet.find((c) => c.id === selected[0]) : undefined;
  const profile = only ? driverProfile(only.driver) : undefined;
  const driverText = only && profile ? (game.quick ?
    profile.title + " · favorite venue " + game.places[profile.favorite].name + " (driver habits apply in the full evening)" :
    profile.title + ": " + profile.description) +
    (only.homeFamiliar.length ? " Knows " + only.homeFamiliar.map((i) => game.places[i].name).join(", ") + "." : "") +
    (only.fatigue >= .8 ? " Tired: park this driver to rest." : "") + " · " : "";
  setText("selection", "Selected: " + (names.join(", ") || "none") + " · " + driverText +
    " · " + (routeStart >= 0 ? "Route from " + game.places[routeStart].name + " · " : "") +
    (garageStart >= 0 ? "Linking " + game.places[garageStart].name + " garage · " : "") +
    (draftFare !== undefined ? "Draft fare $" + draftFare + " · " : "") +
    "C next car · arrows + Enter or 1–7 choose places · hold W + Q sets draft fare · P pause · F speed · Esc cancel" +
    (pending.length && paused ? " · " + pending.length + " orders waiting for resume" : ""));

  el("ending").hidden = !game.over;
  if (game.over) {
    el("ending").querySelector("h2")!.textContent = game.won ? "Wen's Cabs wins!" : "Wen's Cabs loses";
    setText("endtext", game.won ? "You carried " + game.carried + " riders; Sorel carried " + game.rivalCarried + "." : (game.killedBy ?? ""));
    recordEnd();
  }
  if (game.lastHonk !== previousHonk) { sound("honk"); previousHonk = game.lastHonk; }
  if (game.over && !previousOver && game.won) sound("win");
  previousOver = s.over;
  view.render(game, selected, routeStart, cursor);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
