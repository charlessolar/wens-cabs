import { RULES, TIMES, VEHICLES, type BuyKind } from "../data/city";
import type { Car, Game, Route } from "./types";
import { addCar, dist, load } from "./riders";

export const wageInterval = (g: Game) => g.quick ? 6 : 20;
export const fleetOf = (g: Game) => g.cars.filter((c) => c.owner === "wen");

export function carWage(g: Game, c: Car): number {
  if (c.owner !== "wen" || g.fleetRule === "dull") return 0;
  if (c.parked) return RULES.parkedWage;
  const base = c.kind === "taxi" || c.kind === "van" || c.kind === "bigvan" ? VEHICLES[c.kind].wage : 5;
  const festival = g.clock >= TIMES.festival ? 2 : 0;
  if (g.fleetRule === "trips") return 0;
  if (g.fleetRule === "commission") return Math.ceil(base / 3);
  if (!g.quick) {
    const full = c.kind === "taxi" ? 3 : c.kind === "van" ? 5 : c.kind === "bigvan" ? 8 : 3;
    return full + (g.clock >= TIMES.festival ? 4 : 0);
  }
  if (g.clock >= TIMES.share) return Math.ceil((base + festival) / 2);
  return base + festival;
}
export function wageBill(g: Game): number {
  if (g.fleetRule === "dull") return 0;
  return fleetOf(g).reduce((n, c) => n + carWage(g, c), 0) +
    (g.places.filter((p) => p.garage).length - 1) * VEHICLES.garage.wage +
    (g.workshops ?? []).length * 10;
}
export function pay(g: Game, amount: number) {
  g.cash -= amount;
  g.wages += amount;
}
export function deliveryPay(g: Game, c: Car, amount: number) {
  g.cash += amount;
  g.income += amount;
  c.earned += amount;
  if (g.fleetRule === "commission" && g.mode !== "routes") {
    const cut = Math.round(amount * 0.4);
    pay(g, cut);
    c.earned -= cut;
  }
}
export function tripCost(g: Game, c: Car) {
  if (c.owner !== "wen" || g.fleetRule !== "trips" || g.mode === "routes") return;
  const cost = c.kind === "taxi" ? 2 : c.kind === "van" ? 3 : 4;
  pay(g, cost);
  if (!load(c)) g.emptyWages += cost;
}

export function effectiveRoute(g: Game, c: Car): Route | undefined {
  const id = c.loan >= 0 ? c.loan : c.route;
  return g.routes.find((r) => r.id === id);
}
export function serves(r: Route, a: number, b: number) {
  return (r.from === a && r.to === b) || (r.from === b && r.to === a);
}
export function otherEnd(r: Route, at: number) {
  return r.from === at ? r.to : r.to === at ? r.from : -1;
}
export function garageCapacity(g: Game) {
  return g.places.filter((p) => p.garage).length * RULES.garageSpaces;
}

export function buy(g: Game, kind: BuyKind, place: number, selected?: number, direct?: { route?: number; garage?: number }): string | null {
  const spec = VEHICLES[kind];
  if (!spec) return "Choose a taxi, van, big van or garage.";
  if (g.mode === "routes") return "This practice shift has a fixed fleet. Draw routes and set fares.";
  const p = g.places[place];
  if (!p || !p.open) return "Choose an open place.";
  const opens = kind === "garage" && !g.quick ? RULES.earlyGarage : spec.opens;
  if (g.clock < opens) return spec.name + " opens at " + Math.floor(opens / 60) + ":" + String(opens % 60).padStart(2, "0") + ".";
  if (g.cash < spec.price) return "Need $" + Math.ceil(spec.price - g.cash) + " more for a " + spec.name.toLowerCase() + ".";
  if (kind === "garage") {
    if (p.garage) return "This place already has a garage.";
    if (g.places.filter((q) => q.garage).length >= RULES.maxGarages) return "Wen's Cabs can run at most four garages.";
    g.cash -= spec.price; g.spent += spec.price; p.garage = true;
    g.message = "Garage built at " + p.name + ". It houses four more cars.";
    return null;
  }
  if (fleetOf(g).length >= garageCapacity(g)) return "Garages are full. Build a garage for more cars.";
  const garages = g.places.filter((q) => q.garage).sort((a, b) => dist(a, p) - dist(b, p) || a.id - b.id);
  const base = garages[0];
  // A full garage cannot house another car; use another garage with space.
  const requested = direct?.garage !== undefined ? garages.find((q) => q.id === direct.garage) : undefined;
  if (requested && fleetOf(g).filter((c) => c.garage === requested.id).length >= RULES.garageSpaces)
    return requested.name + " garage is full. Choose another garage or upgrade these cars.";
  const freeBase = requested ?? garages.find((q) => fleetOf(g).filter((c) => c.garage === q.id).length < RULES.garageSpaces) ?? base;
  const c = addCar(g, "wen", kind, freeBase.id);
  g.cash -= spec.price; g.spent += spec.price;
  const chosen = g.cars.find((x) => x.id === selected && x.owner === "wen");
  const chosenRoute = chosen ? effectiveRoute(g, chosen) : undefined;
  const directRoute = direct?.route !== undefined ? g.routes.find((r) => r.id === direct.route) : undefined;
  const r = directRoute ?? (chosenRoute && (chosenRoute.from === place || chosenRoute.to === place) ? chosenRoute :
    [...g.routes].reverse().find((r) => r.from === place || r.to === place));
  c.route = r?.id ?? -1;
  g.message = "Bought " + spec.name.toLowerCase() + " for $" + spec.price + ". " + c.driver + " is driving.";
  return null;
}

function connected(g: Game, a: number, b: number): boolean {
  const seen = new Set([a]);
  const todo = [a];
  while (todo.length) {
    const x = todo.pop()!;
    if (x === b) return true;
    for (const [u, v] of g.links) {
      const y = u === x ? v : v === x ? u : -1;
      if (y >= 0 && !seen.has(y)) { seen.add(y); todo.push(y); }
    }
  }
  return false;
}

export function routeDemand(g: Game, r: Route): number {
  let n = 0;
  for (const [a, b] of [[r.from, r.to], [r.to, r.from]]) {
    const p = g.places[a];
    for (const q of p.queue) if (q.dest === b) n += q.size;
    if (!p.home && p.lit && p.changesAt - g.clock < (g.quick ? 5 : 20)) {
      n += Math.floor(p.inside.length / 2);
    }
  }
  return n;
}

// Lending is opt-in for each car. Any revoked permission returns the car to its assigned route.
export function recallLoans(g: Game) {
  for (const c of fleetOf(g)) {
    if (c.loan < 0) continue;
    const own = g.routes.find((r) => r.id === c.route);
    const loan = g.routes.find((r) => r.id === c.loan);
    const linked = !!loan && [...[loan.from, loan.to].filter((i) => g.places[i].garage),
      ...fleetOf(g).filter((x) => x.route === loan.id).map((x) => x.garage)]
      .some((p) => p !== c.garage && connected(g, c.garage, p));
    if (!c.lend || !own || own.keep || !linked) {
      c.loan = -1;
      if (!c.passengers.length && c.dispatch < 0 && !c.parked && own) {
        if (c.at >= 0) c.wait = Math.min(c.wait, 0.1);
        else c.target = betterEnd(g, c, own);
      }
    }
  }
}

export function shareCars(g: Game) {
  recallLoans(g);
  if (!g.links.length || g.clock < TIMES.share) return;
  const fleet = fleetOf(g);
  const active = fleet.filter((c) => !c.parked);
  const needs = g.routes.map((r) => ({
    r, need: routeDemand(g, r) - active.filter((c) => (c.loan >= 0 ? c.loan : c.route) === r.id).reduce((n, c) => n + c.capacity - load(c), 0),
  })).filter((x) => x.need >= 4).sort((a, b) => b.need - a.need);
  for (const { r } of needs) {
    const candidates = active.filter((c) => {
      if (c.passengers.length || c.loan >= 0 || c.dispatch >= 0 || c.route < 0 || c.route === r.id) return false;
      const own = g.routes.find((x) => x.id === c.route);
            if (!own || own.keep || !c.lend || c.fatigue >= 0.85) return false;
      const same = active.filter((x) => x.route === own.id && x.loan < 0);
      if (same.length <= 1) return false;
      const remaining = same.filter((x) => x !== c).reduce((n, x) => n + x.capacity, 0);
      if (remaining < routeDemand(g, own)) return false;
      const targetGarages = [r.from, r.to].filter((i) => g.places[i].garage);
      const routeCars = active.filter((x) => x.route === r.id);
      const pools = [...targetGarages, ...routeCars.map((x) => x.garage)];
      return pools.some((p) => p !== c.garage && connected(g, c.garage, p));
    }).sort((a, b) => Math.min(dist(a, g.places[r.from]), dist(a, g.places[r.to])) -
      Math.min(dist(b, g.places[r.from]), dist(b, g.places[r.to])));
    const c = candidates[0];
    if (c) {
      c.loan = r.id;
      g.loans++;
      if (c.at < 0) c.target = betterEnd(g, c, r);
      g.message = c.driver + " was lent to " + g.places[r.from].name + "–" + g.places[r.to].name + ".";
      break;
    }
  }
}

export function betterEnd(g: Game, c: Car, r: Route): number {
  const score = (id: number) => {
    const p = g.places[id], o = otherEnd(r, id);
    let s = 0;
    for (const q of p.queue) if (q.dest === o && q.size <= c.capacity) s += q.size;
    if (!p.home && p.lit && p.changesAt - g.clock <= (g.quick ? 4 : 15)) s += p.inside.length * 0.7;
    return s * 2 - dist(c, p) * 0.15;
  };
  return score(r.from) >= score(r.to) ? r.from : r.to;
}
