import { FARES, LEVELS, PLACES, RULES, STEP, TIMES, VEHICLES, driverProfile } from "../data/city";
import type { Action, Car, Game, Party, Place, Route } from "./types";
import * as R from "./riders";
import { addCar, closeVenue, createBase, dist, load, people, random } from "./riders";
import * as Fleet from "./fleet";
import { betterEnd, buy, recallLoans, effectiveRoute, fleetOf, garageCapacity, otherEnd, pay, deliveryPay, routeDemand, serves, shareCars, tripCost, wageBill, wageInterval } from "./economy";
import { charging, sweeping, updateEvents, recordLoss, whyMissed, largestLoss, clockLabel, eventText } from "./events";

export type { Action, Game, Car, Party, Place, Route } from "./types";
export { STEP, FARES };
export const COSTS = { taxi: VEHICLES.taxi.price, van: VEHICLES.van.price, garage: VEHICLES.garage.price, bigvan: VEHICLES.bigvan.price };

function setSchedule(g: Game, p: Place, initial = false) {
  if (!g.quick) {
    if (initial && p.id === 2) p.changesAt = 90;
    else if (initial && p.id === 1) p.changesAt = 240 + Math.floor(random(g) * 60);
    else if (initial && p.lit && p.id !== 6) p.changesAt = g.clock + 100 + Math.floor(random(g) * 61);
    else if (p.lit) p.changesAt = g.clock + 70 + Math.floor(random(g) * 41);
    else p.changesAt = g.clock + 30 + Math.floor(random(g) * 11);
    if (p.id === 6) {
      if (g.clock < TIMES.festivalClose) p.changesAt = TIMES.festivalClose;
      else if (!p.lit) p.changesAt = Infinity;
    }
    if (p.id === 1 && p.lit && g.clock < TIMES.marketClose && p.changesAt > TIMES.marketClose) p.changesAt = TIMES.marketClose;
    if (p.id === 1 && !p.lit && g.clock < TIMES.marketClose && p.changesAt > TIMES.marketClose - 20) p.changesAt = TIMES.marketClose - 20;
  } else {
    p.changesAt = g.clock + (p.lit ? 6 + Math.floor(random(g) * 5) : 4 + Math.floor(random(g) * 3));
  }
}

export function startGame(seed = 1, level = 1): Game {
  const g = createBase(seed, level);
  const spec = LEVELS[g.level];
  g.mode = spec.mode;
  g.largeGroups = g.routeRule !== "dull" && random(g) < 0.5;
  for (let i = 0; i < 4; i++) random(g);

  // Seeded neighborhoods: two venues attract most visitors, and the order changes each night.
  const west = [1, 2, 3];
  if (g.routeRule !== "dull") {
    const order = [...west];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random(g) * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    g.places[order[0]].attraction = 3.2;
    g.places[order[1]].attraction = 1.5;
    g.places[order[2]].attraction = 0.45;
  }

  for (const p of g.places) {
    if (!p.open || p.home) continue;
    setSchedule(g, p, true);
    p.sorelFare = g.routeRule === "dull" ? 2 : random(g) < 0.35 ? 3 : 2;
    p.sorelNextFare = p.sorelFare;
  }
  if (g.quick && g.routeRule !== "dull") {
    const venues = g.places.filter((p) => p.open && !p.home);
    const first = venues.slice().sort((a, b) => b.attraction - a.attraction)[0];
    for (const p of venues) {
      p.changesAt = g.clock + 5 + Math.floor(random(g) * 8);
      const count = p === first ? 5 + Math.floor(random(g) * 3) : Math.floor(random(g) * 5);
      for (let i = 0; i < count; i++) {
        const home = g.places[4].open && random(g) < 0.45 ? 4 : 0;
        p.inside.push(R.newVisitor(g, home));
      }
    }
    if (first) first.changesAt = g.clock + 3 + Math.floor(random(g) * 3);
  }
  if (g.routeRule === "dull") {
    for (const p of g.places) { p.attraction = 1; if (!p.home && p.open) p.changesAt = g.clock + 6; }
  }
  // Apartments has its own visible Sorel price.
  g.places[0].sorelFare = 2;

  const first = addCar(g, "wen", "taxi", 0);
  const sorelCount = !g.quick ? 2 : g.clock >= TIMES.share ? 6 : g.clock >= TIMES.follow ? 4 : 3;
  for (let i = 0; i < sorelCount; i++) addCar(g, "sorel", "sorel", i === 2 ? 1 : 0);

  const addRoute = (from: number, to: number, fare = 4) => {
    let r = g.routes.find((r) => serves(r, from, to));
    if (!r) { r = { id: g.nextId++, from, to, fare, keep: false }; g.routes.push(r); }
    return r;
  };
  if (g.mode === "routes") {
    addCar(g, "wen", "van", 0);
  }
  if (g.mode === "fleet") {
    for (const v of [1, 2, 3]) addRoute(0, v, 4);
    first.route = g.routes.reduce((a, b) => routeDemand(g, b) > routeDemand(g, a) ? b : a).id;
  }
  if (g.clock >= TIMES.share) {
    g.cash = g.startCash = 260;
    g.places[3].garage = true;
    g.places[4].garage = g.clock >= TIMES.canal;
    const setups: [number, number, "taxi" | "van" | "bigvan"][] = [
      [0, 1, "taxi"], [0, 2, "van"], [0, 3, "van"], [4, 5, "taxi"], [4, 5, "van"], [0, 1, "van"],
    ];
    setups.forEach(([a, b, k], i) => {
      const c = i === 0 ? first : addCar(g, "wen", k, a === 4 ? 4 : i === 2 ? 3 : 0);
      c.route = addRoute(a, b).id;
    });
    if (g.clock >= TIMES.big) {
      addCar(g, "sorel", "sorelvan", 4);
      addCar(g, "sorel", "sorelvan", 0);
    }
    if (g.clock >= TIMES.festival) {
      addCar(g, "sorel", "sorelvan", 6);
      const c = fleetOf(g)[2];
      c.route = addRoute(0, 6).id;
      if (g.quick) {
        const f = g.places[6];
        f.changesAt = g.clock + 3;
        for (let i = 0; i < 16; i++) f.inside.push(R.newVisitor(g, i % 3 === 0 ? 0 : 4));
        f.lit = true;
      }
    }
    // Later bookmarks have already passed earlier additions.
    g.milestones.push(...[TIMES.follow, 300, TIMES.canal, TIMES.share, TIMES.announceBig, TIMES.big].map(String));
    if (g.clock >= TIMES.festival) g.milestones.push(...[TIMES.festival, TIMES.marketClose, TIMES.marketClose - 30].map(String));
  } else if (g.clock >= TIMES.follow) {
    g.milestones.push("180");
  }
  for (let i = 0; i < 8; i++) R.spawn(g);
  if (g.routeRule === "dull") {
    for (const c of fleetOf(g)) c.route = addRoute(0, 1).id;
  }
  if (g.clock >= TIMES.canal) {
    // Clear any stale initial state is unnecessary: all late places start open.
  }
  if (g.level === 3 || g.level === 4) {
    g.message = g.level === 3 ?
      "Most new visitors are at Station and want to cross the canal to west-side venues. Redraw routes or share cars." :
      "Many visitors need new routes, and Sorel's bigger cars are competing for groups. Redraw routes and use the right vans.";
  }
  return g;
}

function refuse(g: Game, message: string): false { g.message = message; return false; }

function selectedCars(g: Game, a: { car: number; cars?: number[] }): Car[] {
  if (a.cars) return fleetOf(g).filter((c) => a.cars!.includes(c.id));
  return fleetOf(g).filter((c) => a.car === 0 || c.id === a.car);
}

export function applyAction(g: Game, a: Action): boolean {
  const saved = g.shownAdvice?.action;
  const ok = performAction(g, a);
  if (ok && saved) {
    const sameCar = "car" in a && "car" in saved && a.car === saved.car;
    const same =
      (a.type === saved.type && (a.type === "buy" || a.type === "dispatch" || a.type === "link" || sameCar ||
        (a.type === "fare" && saved.type === "fare" && (a.route === saved.route || a.route === 0)))) ||
      (a.type === "park" && (sameCar || ("cars" in a && a.cars?.some((id) => "car" in saved && saved.car === id))));
    if (same) delete g.shownAdvice;
  }
  return ok;
}

function performAction(g: Game, a: Action): boolean {
  if (g.over) return false;
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n < g.places.length && g.places[n].open;
  switch (a.type) {
    case "route": {
      if (g.mode === "fleet") return refuse(g, "This practice shift keeps its routes. Buy or park cars.");
      if (!valid(a.from) || !valid(a.to) || a.from === a.to) return refuse(g, "Choose two different open places.");
      if (a.fare !== undefined && !FARES.includes(a.fare)) return refuse(g, "Choose a fare of $2, $4 or $6.");
      const cars = selectedCars(g, a);
      if (!cars.length) return refuse(g, "Choose one of your cars.");
      let r = g.routes.find((r) => serves(r, a.from, a.to));
      if (!r) {
        r = { id: g.nextId++, from: a.from, to: a.to, fare: a.fare ?? desiredFare(g, a.from, a.to), keep: false, fareSince: g.time };
        g.routes.push(r);
      } else if (a.fare !== undefined) { if (r.fare !== a.fare) r.fareSince = g.time; r.fare = a.fare; }
      g.lastRouteOrder = g.time;
      for (const c of cars) {
        c.route = r.id; c.loan = -1; c.dispatch = -1; c.assignedAt = g.time;
        if (c.lend) delete c.lend;
        if (c.prepared) delete c.prepared;
        if (!c.passengers.length && !c.parked) {
          if (c.at >= 0) c.wait = Math.min(c.wait, 0.1);
          else if (c.target !== r.from && c.target !== r.to) c.target = betterEnd(g, c, r);
        }
      }
      if (g.bao === 1 && serves(r, 1, 0)) {
        const bao = g.places[1].queue.find((q) => q.bao);
        const carrier = cars.find((c) => !c.parked && !c.passengers.length && c.capacity >= 4) ??
          cars.find((c) => c.capacity >= 4);
        if (bao && carrier) {
          carrier.parked = false;
          g.bao = 2;
          if (!carrier.passengers.length) { sendTo(g, carrier, 1); carrier.dispatch = 1; }
        }
      }
      g.message = "Route drawn: " + g.places[r.from].name + " to " + g.places[r.to].name + ", $" + r.fare + " per rider.";
      return true;
    }
    case "fare": {
      if (g.mode === "fleet") return refuse(g, "This practice shift keeps its fares. Buy or park cars.");
      const targets = g.routes.filter((r) => a.routes ? a.routes.includes(r.id) : a.route === 0 || r.id === a.route);
      if (!targets.length) return refuse(g, "Draw a route before setting its fare.");
      if (!FARES.includes(a.fare)) return refuse(g, "Choose a fare of $2, $4 or $6.");
      if (targets.every((r) => r.fare === a.fare)) return true;
      for (const r of targets) { if (r.fare !== a.fare) r.fareSince = g.time; r.fare = a.fare; }
      g.lastFareAdvice = g.time;
      g.message = "Fare set to $" + a.fare + " per rider.";
      return true;
    }
    case "buy": {
      const error = buy(g, a.kind, a.place, a.car, { route: a.route, garage: a.garage });
      if (error) return refuse(g, error);
      g.lastBuy = g.time;
      if (g.mode === "fleet") autoFleet(g, true);
      return true;
    }
    case "park": {
      if (g.mode === "routes") return refuse(g, "This practice shift keeps its fleet driving. Draw routes and set fares.");
      const cars = selectedCars(g, a);
      if (!cars.length) return refuse(g, "Choose one of your cars.");
      const park = cars.some((c) => !c.parked);
      for (const c of cars) {
        c.parked = park;
        if (park) { c.dispatch = -1; c.parkedAt = g.time; }
        else c.wait = 0;
      }
      g.message = park ? "Parking after delivering riders aboard. Drivers rest and cost $1." : "Drivers are back on their routes.";
      return true;
    }
    case "dispatch": {
      if (!valid(a.place)) return refuse(g, "Choose an open place for the free cars.");
      if (g.time < g.dispatchReady) return refuse(g, "Free cars can be sent again in " + Math.ceil(g.dispatchReady - g.time) + " s.");
      const free = fleetOf(g).filter((c) => !c.parked && !c.passengers.length);
      const cars = free.filter((c) => {
        if (!Fleet.festivalAssigned(g, c)) return true;
        const r = g.routes.find((r) => r.id === c.route)!;
        return r.from === a.place || r.to === a.place;
      });
      if (!cars.length) return refuse(g, free.length ? "Only festival cars are free; they stay at Festival Square." : "No free cars to send.");
      for (const c of cars) {
        c.dispatch = a.place;
        if (c.at !== a.place) sendTo(g, c, a.place);
        c.wait = 0;
        c.curbWait = 0;
      }
      g.dispatchReady = g.time + (g.quick ? 12 : RULES.dispatchCooldown);
      g.lastHonk = g.time;
      g.message = "Sent " + cars.length + " free car" + (cars.length === 1 ? "" : "s") + " to " + g.places[a.place].name + ".";
      return true;
    }
    case "sell": {
      const c = fleetOf(g).find((c) => c.id === a.car);
      if (!c) return refuse(g, "Choose one of your cars.");
      if (c === fleetOf(g)[0]) return refuse(g, "Wen keeps the original taxi.");
      if (c.passengers.length) return refuse(g, "Deliver the riders before selling this car.");
      const refund = Math.floor(c.price / 2);
      g.cash += refund; g.sold += refund;
      g.cars = g.cars.filter((x) => x !== c);
      g.message = "Sold car for $" + refund + ".";
      return true;
    }
    case "link": {
      if (g.clock < TIMES.share) return refuse(g, "Garages can share cars from " + clockLabel(TIMES.share) + ".");
      if (!valid(a.from) || !valid(a.to) || a.from === a.to || !g.places[a.from].garage || !g.places[a.to].garage)
        return refuse(g, "Draw between two different garages to share cars.");
      const i = g.links.findIndex(([x, y]) => (x === a.from && y === a.to) || (x === a.to && y === a.from));
      if (i >= 0) { g.links.splice(i, 1); g.message = "Garages no longer share cars on this link."; }
      else { g.links.push([a.from, a.to]); g.message = "Garages linked. Cars stay on your routes unless you allow lending."; }
      recallLoans(g);
      return true;
    }
    case "keep": {
      const r = g.routes.find((r) => r.id === a.route);
      if (!r) return refuse(g, "Choose a route first.");
      const cars = fleetOf(g).filter((c) => c.route === r.id);
      const allow = !cars.some((c) => c.lend);
      if (allow && g.clock < TIMES.share) return refuse(g, "Garages can share cars from " + clockLabel(TIMES.share) + ".");
      r.keep = false;
      for (const c of cars) { if (allow) c.lend = true; else delete c.lend; }
      recallLoans(g);
      g.message = allow ? "This route can lend cars to linked garages." : "This route keeps its cars.";
      return true;
    }
    case "lend": {
      if (a.allow && g.clock < TIMES.share) return refuse(g, "Garages can share cars from " + clockLabel(TIMES.share) + ".");
      const cars = selectedCars(g, a);
      if (!cars.length) return refuse(g, "Choose a route or garage.");
      for (const c of cars) {
        if (a.allow) {
          c.lend = true;
          const r = g.routes.find((r) => r.id === c.route);
          if (r) r.keep = false;
        } else delete c.lend;
      }
      recallLoans(g);
      g.message = a.allow ? "Selected cars may be lent to linked garages." : "Selected cars keep their assigned routes.";
      return true;
    }
    case "follow": {
      if (g.mode === "fleet") return refuse(g, "This practice shift keeps its routes.");
      const cars = selectedCars(g, a);
      if (!cars.length) return refuse(g, "Choose a route or garage.");
      if (a.allow && cars.some((c) => c.route < 0)) return refuse(g, "Draw a route for these cars first.");
      for (const c of cars) {
        if (a.allow) { c.follow = true; delete c.prepared; }
        else delete c.follow;
      }
      g.message = a.allow ? "These cars will move together to busier groups when their route runs out of riders." :
        "These cars will stay on the routes you drew.";
      return true;
    }
    case "upgrade": {
      const error = Fleet.upgrade(g, selectedCars(g, a));
      return error ? refuse(g, error) : true;
    }
    case "invest": {
      const error = Fleet.invest(g, a.kind, a.place);
      return error ? refuse(g, error) : true;
    }
    case "prepare": {
      if (g.mode === "fleet") return refuse(g, "This practice shift keeps its routes.");
      const cars = selectedCars(g, a);
      if (!cars.length) return refuse(g, "Choose a route or garage.");
      if (a.when === "cancel") {
        for (const c of cars) delete c.prepared;
        g.message = "Planned move cancelled.";
        return true;
      }
      const allowed = (i: number) => valid(i) || (a.when === "festival" && i === 6);
      if (!allowed(a.from) || !allowed(a.to) || a.from === a.to) return refuse(g, "Choose two different open places.");
      if (a.when === "festival" && (g.quick || g.clock >= TIMES.festival)) return refuse(g, "Plan a festival move before the full evening's festival starts.");
      if (a.when === "dark" && !cars.some((c) => {
        const r = g.routes.find((r) => r.id === c.route);
        return r && [r.from, r.to].some((i) => !g.places[i].home);
      })) return refuse(g, "These cars need a current route to a venue.");
      for (const c of cars) { c.prepared = { from: a.from, to: a.to, when: a.when }; delete c.follow; }
      g.message = "Planned: " + cars.length + " car" + (cars.length === 1 ? "" : "s") + " will move to " +
        g.places[a.from].name + "–" + g.places[a.to].name +
        (a.when === "festival" ? " when the festival starts." : " after their venue closes and its waiting groups are collected.");
      return true;
    }
  }
  return false;
}

function speedOf(g: Game, c: Car): number {
  if (c.owner === "sorel") return c.kind === "sorelvan" ? 5.8 : 6.2;
  const base = c.kind === "taxi" ? VEHICLES.taxi.speed : c.kind === "van" ? VEHICLES.van.speed : VEHICLES.bigvan.speed;
  let speed = base * (g.mode !== "routes" && c.fatigue >= 0.8 ? 0.7 : 1);
  if (!g.quick && c.owner === "wen") {
    const profile = driverProfile(c.driver);
    if (profile.trait === "groups" && c.passengers.some((q) => q.size >= 3)) speed *= 1.15;
    // Drivers know the shortcuts around their favorite venue.
    if (c.target === profile.favorite) speed *= 1.1;
  }
  if (c.owner === "wen" && g.workshops?.includes(c.garage)) speed *= 1.35;
  return speed;
}

function sendTo(g: Game, c: Car, target: number) {
  if (c.at === target && c.target < 0) return;
  if (c.at === target) { c.dispatch = target; return; }
  c.at = -1; c.target = target; c.curb = false; c.curbWait = 0;
  if (c.dispatch < 0 || c.dispatch === target) tripCost(g, c);
}

const XS = [...new Set(PLACES.map((p) => p.x))];
const ZS = [...new Set(PLACES.map((p) => p.z))];
const same = (a: number, b: number) => Math.abs(a - b) < 1e-7;

function move(g: Game, c: Car): boolean {
  const to = g.places[c.target];
  let remaining = speedOf(g, c) * STEP;
  let guard = 0;
  while (remaining > 1e-9 && guard++ < 4) {
    if (same(c.x, to.x) && same(c.z, to.z)) return true;
    let horizontal: boolean;
    if (same(c.x, to.x)) horizontal = false;
    else if (same(c.z, to.z)) horizontal = true;
    else if (ZS.some((z) => same(z, c.z))) horizontal = true;
    else if (XS.some((x) => same(x, c.x))) horizontal = false;
    else horizontal = true;
    const current = horizontal ? c.x : c.z;
    const goal = horizontal ? to.x : to.z;
    const d = Math.abs(goal - current);
    const amount = Math.min(d, remaining);
    const next = amount >= d ? goal : current + Math.sign(goal - current) * amount;
    if (horizontal) c.x = next; else c.z = next;
    remaining -= amount;
  }
  return same(c.x, to.x) && same(c.z, to.z);
}

function eta(g: Game, c: Car, p: Place): number {
  if (c.at === p.id) return 0;
  if (c.target === p.id && !c.passengers.length) return dist(c, p) / speedOf(g, c);
  return Infinity;
}

function wenFare(g: Game, c: Car, p: Place, dest: number): number | null {
  if (c.dispatch === p.id) {
    return g.routes.find((r) => serves(r, p.id, dest))?.fare ?? (p.home ? desiredFare(g, p.id, dest) : 4);
  }
  const r = effectiveRoute(g, c);
  if (!r || !serves(r, p.id, dest)) return null;
  return r.fare;
}

function accepts(g: Game, c: Car, p: Place, q: Party, fare: number): boolean {
  if (q.bao) return true;
  if (q.size > c.capacity - load(c)) return false;
  if (c.deliver >= 0 && c.deliver !== q.dest) return false;
  if (c.owner === "sorel") return true;
  if (g.routeRule === "dull") return true;
  const familiar = c.homeFamiliar.includes(p.id) ||
    (!g.quick && c.owner === "wen" && driverProfile(c.driver).trait === "local" && driverProfile(c.driver).favorite === p.id);
  let limit = q.size <= 2 ? 4 : q.size === 3 ? 4 : 6;
  if (familiar) limit = Math.min(6, limit + 2);
  // A party that has waited most of its patience accepts a higher fare.
  if (g.time - q.since > patience(g) * 0.65) limit = 6;
  return fare <= limit;
}

export const patience = (g: Game) => g.quick ? 16 : RULES.patience;

function playerPrefersOther(g: Game, c: Car, p: Place, q: Party, fare: number): boolean {
  if (g.routeRule === "dull" || q.bao) return false;
  if (q.loyal) {
    if (c.owner === "wen") return false;
    return Fleet.serviceCars(g, p.id, q).some((o) => {
      const f = wenFare(g, o, p, q.dest);
      return f !== null && accepts(g, o, p, q, f) && eta(g, o, p) <= 12;
    });
  }
  const horizon = g.quick ? 4 : 12;
  const reserved = new Map<number, number>();
  // Cheaper cars can serve only as many waiting riders as they have seats.
  for (const w of p.queue) {
    let chosen = -1;
    for (const o of g.cars) {
      if (o.owner === c.owner || o.parked || (o.passengers.length && o.deliver !== w.dest)) continue;
      const t = eta(g, o, p);
      if (t > horizon) continue;
      const currentFare = w === q ? fare : (c.owner === "sorel" ? sorelFareFor(g, c, p) : wenFare(g, c, p, w.dest));
      if (currentFare === null) continue;
      if (o.owner === "sorel" && o.kind === "sorelvan" && charging(g)) continue;
      const of = o.owner === "sorel" ? sorelFareFor(g, o, p) : wenFare(g, o, p, w.dest);
      if (of === null || !accepts(g, o, p, w, of)) continue;
      const used = reserved.get(o.id) ?? 0;
      if (used + w.size > o.capacity - load(o)) continue;
      const better = of < currentFare ||
        (of === currentFare && t < eta(g, c, p)) ||
        (of === currentFare && c.owner === "sorel" && o.owner === "wen" && o.at === p.id && o.homeFamiliar.includes(p.id));
      if (better) { chosen = o.id; reserved.set(o.id, used + w.size); break; }
    }
    if (w === q) return chosen >= 0;
  }
  return false;
}

export function sorelFareFor(g: Game, c: Car, p: Place): number {
  if (c.kind === "sorelvan" && sweeping(g) && g.sweep!.place === p.id) return 1;
  return p.sorelFare;
}

function board(g: Game, c: Car, p: Place) {
  if (c.parked || c.at !== p.id) return;
  if (c.owner === "sorel" && c.kind === "sorelvan" && charging(g)) return;
  if (c.owner === "wen" && c.dispatch < 0 && !effectiveRoute(g, c)) return;
  // Groups board first; otherwise the longest-waiting party boards first.
  const queue = [...p.queue].sort((a, b) => {
    if (a.bao || b.bao) return Number(!!b.bao) - Number(!!a.bao);
    if (c.dispatch === p.id || c.kind === "van" || c.kind === "bigvan") {
      const ag = Number(a.size > 2), bg = Number(b.size > 2);
      if (ag !== bg) return bg - ag;
    }
    return a.since - b.since;
  });
  for (const q of queue) {
    if (q.bao && (c.owner !== "wen" || g.bao !== 2)) continue;
    const fare = c.owner === "sorel" ? sorelFareFor(g, c, p) : wenFare(g, c, p, q.dest);
    if (fare === null) continue;
    if (!accepts(g, c, p, q, fare)) {
      if (c.owner === "wen" && q.size <= c.capacity && (c.deliver < 0 || c.deliver === q.dest)) q.reason = "Won't pay $" + fare;
      else if (c.owner === "sorel" && q.size > c.capacity) q.reason = "Group too large for Sorel";
      continue;
    }
    if (playerPrefersOther(g, c, p, q, fare)) {
      q.reason = c.owner === "wen" ? "Waiting for Sorel ($" + p.sorelFare + ")" : "Waiting for a familiar Wen driver";
      continue;
    }
    const index = p.queue.indexOf(q);
    if (index < 0) continue;
    if (c.owner === "sorel") recordLoss(g, whyMissed(g, p, q, c), p.id, q.dest, q.size);
    p.queue.splice(index, 1);
    q.fare = fare;
    c.passengers.push(q);
    c.deliver = q.dest;
  }
}

function arrive(g: Game, c: Car, index: number) {
  const p = g.places[index];
  c.x = p.x; c.z = p.z; c.at = index; c.target = -1; c.curb = true; c.curbWait = 0;
  let paid = 0;
  let groups = 0;
  const delivered = c.passengers;
  for (const q of delivered) {
    if (c.owner === "wen") {
      paid += q.size * q.fare;
      g.carried += q.size;
      if (q.fare === 2) g.lowFareRiders = (g.lowFareRiders ?? 0) + q.size;
      if (q.size > 2) {
        g.groupsCarried += q.size; groups += q.size;
        if (!g.quick && g.clock < TIMES.festival) g.regulars = (g.regulars ?? 0) + q.size;
      }
      if (g.clock >= TIMES.festival) g.festival += q.size;
      g.deliveries.push({ time: g.time, route: c.loan >= 0 ? c.loan : c.route, place: index, size: q.size });
      if (q.bao) g.bao = 3;
    } else {
      g.rivalCarried += q.size;
      if (g.clock >= TIMES.festival) g.rivalFestival += q.size;
    }
    if (p.home) g.homeCount += q.size;
    else R.enterVenue(g, p, q);
  }
  if (c.owner === "wen" && delivered.length) {
    deliveryPay(g, c, paid);
    c.trips++;
    if (groups) g.lastHonk = g.time;
    if (!p.home && !c.homeFamiliar.includes(p.id)) {
      // Each driver's own second delivery to a venue makes the riders there know them.
      c.visited ??= [];
      if (c.visited.includes(p.id)) {
        c.homeFamiliar.push(p.id);
        g.message = c.driver + " is now a familiar driver at " + p.name + ".";
      } else c.visited.push(p.id);
    }
  }
  c.passengers = [];
  c.deliver = -1;
  c.loan = delivered.length && c.loan >= 0 ? -1 : c.loan;
  if (c.dispatch === index && !delivered.length) {
    board(g, c, p);
    if (!c.passengers.length) {
      c.wait = 1;
      return;
    }
  }
  c.dispatch = -1;
  board(g, c, p);
  c.wait = c.owner === "sorel" ? (g.quick ? 0.7 : 2.5) : c.passengers.length ? 0.5 : 0.65;
  if (!g.quick && c.owner === "wen" && driverProfile(c.driver).trait === "quick") c.wait *= 0.5;
  c.convoyWait = false;
}

function depart(g: Game, c: Car) {
  if (c.parked) {
    if (c.passengers.length) { sendTo(g, c, c.deliver); }
    return;
  }
  if (c.passengers.length) {
    const here = g.places[c.at];
    // Loaded vans at the dark market wait briefly for other vans that are about to arrive.
    if (!g.quick && c.owner === "wen" && here?.id === 1 && !here.lit &&
        (c.kind === "van" || c.kind === "bigvan") && load(c) >= 4 && !c.convoyWait &&
        !c.passengers.some((q) => q.bao)) {
      c.convoyWait = true;
      const near = fleetOf(g).filter((o) => o !== c && (o.kind === "van" || o.kind === "bigvan") &&
        !o.parked && (o.at === 1 || (o.target === 1 && dist(o, here) < 12)));
      if (near.length && g.time - g.lastHonk > 1) { c.wait = 1.5; return; }
    }
    const p = g.places[c.at];
    sendTo(g, c, c.deliver);
    if (c.owner === "wen" && p && p.id === 1 && !p.lit && (c.kind === "van" || c.kind === "bigvan") && load(c) >= 4) {
      g.lastHonk = g.time;
      marketDepartures(g, c);
    }
    return;
  }
  const p = g.places[c.at];
  if (!p) return;
  if (c.dispatch >= 0 && c.dispatch !== c.at) { sendTo(g, c, c.dispatch); return; }
  board(g, c, p);
  if (c.passengers.length) { depart(g, c); return; }
  if (c.dispatch === c.at) c.dispatch = -1;

  if (c.owner === "sorel" && c.kind === "sorelvan" && charging(g)) {
    c.wait = .5;
    return;
  }
  if (c.owner === "sorel") {
    let best = -1, bestScore = -Infinity;
    for (const q of g.places) {
      if (!q.open || q.id === c.at) continue;
      let count = 0;
      for (const w of q.queue) if (!w.bao && w.size <= c.capacity) count += w.size;
      const incoming = g.cars.filter((o) => o !== c && o.owner === "sorel" && !o.passengers.length && (o.target === q.id || o.at === q.id)).length;
      let score = count - incoming * c.capacity * 0.85;
      if (q.home) score += 2.5;
      if (q.id === g.sorelTarget && g.time >= g.followAt) score += 3;
      if (c.kind === "sorelvan" && g.sweep && g.sweep.place === q.id && g.clock < g.sweep.end) score += 12 + q.inside.length * .3;
      if (!g.quick && q.sorelFare === 1) score += g.clock >= TIMES.festival ? 8 : 3;
      // Sorel also follows crowds inside a venue that is about to close.
      if (!q.home && q.lit && q.changesAt - g.clock < (g.quick ? 3 : 12)) score += c.capacity > 2 ? q.inside.length * 0.6 : 0.5;
      score -= dist(c, q) * 0.08;
      if (score > bestScore) { bestScore = score; best = q.id; }
    }
    if (best >= 0) sendTo(g, c, best);
    return;
  }

  const r = effectiveRoute(g, c);
  if (!r) {
    if (c.at !== c.garage && g.places[c.garage]) sendTo(g, c, c.garage);
    return;
  }
  const other = otherEnd(r, c.at);
  if (other < 0) { sendTo(g, c, betterEnd(g, c, r)); return; }
  const here = p, there = g.places[other];
  if (!here.home && here.lit && here.changesAt - g.clock <= (g.quick ? 2 : 10) && here.inside.length > 0) {
    c.wait = 0.25; return;
  }
  const hereWaits = here.queue.some((q) => q.dest === other && q.size <= c.capacity);
  const thereWaits = there.queue.some((q) => q.dest === here.id && q.size <= c.capacity);
  if (here.home && !there.lit && !thereWaits && !here.queue.some((q) => q.dest === other)) {
    c.wait = 0.5; return;
  }
  if (!hereWaits && !thereWaits && here.home && g.routeRule !== "dull") {
    const closingSoon = there.lit && there.inside.length > 0 && there.changesAt - g.clock <= dist(c, there) / speedOf(g, c) + 3;
    if (!closingSoon) {
      // Keep shuttling only when there is a reason; short waits save empty driving.
      c.wait = 0.5; return;
    }
  }
  sendTo(g, c, other);
}

function marketDepartures(g: Game, c: Car) {
  const recent = g.events.filter((e) => e.startsWith("van:")).map((e) => {
    const [, t, id] = e.split(":");
    return { t: Number(t), id: Number(id) };
  }).filter((e) => g.time - e.t <= 5);
  g.events = g.events.filter((e) => !e.startsWith("van:") || g.time - Number(e.split(":")[1]) <= 5);
  g.events.push("van:" + g.time + ":" + c.id);
  const ids = new Set([...recent.map((e) => e.id), c.id]);
  const market = g.places[1];
  const blocked = g.cars.some((o) => o.owner === "sorel" && o.capacity < 4 && dist(o, market) <= 14);
  const tooLarge = market.queue.some((q) => q.size > 2);
  if (ids.size >= 3 && (!g.quick ? (blocked || tooLarge) : true) && !g.events.some((e) => e.startsWith("best:") && g.time - Number(e.split(":")[1]) < 15)) {
    g.bestMoments++;
    g.events.push("best:" + g.time);
    g.message = "Full vans are leaving the dark Night Market together!";
  }
}

function autoFleet(g: Game, force = false) {
  if (g.mode !== "fleet") return;
  for (const c of fleetOf(g)) {
    if (c.parked || c.passengers.length || c.dispatch >= 0) continue;
    if (!force && c.at < 0) continue;
    const score = (r: Route) => {
      let s = 0;
      for (const id of [r.from, r.to]) {
        const p = g.places[id], o = otherEnd(r, id);
        for (const q of p.queue) if (q.dest === o && q.size <= c.capacity) s += q.size;
        if (!p.home && p.lit) s += p.inside.length * (p.changesAt - g.clock < 5 ? 0.6 : 0.15);
      }
      const assigned = fleetOf(g).filter((o) => o !== c && !o.parked && o.route === r.id).length;
      return s / (1 + assigned * 0.8);
    };
    const best = [...g.routes].sort((a, b) => score(b) - score(a))[0];
    const current = effectiveRoute(g, c);
    if (best && (!current || (score(best) > score(current) + 1.5))) {
      c.route = best.id;
      if (c.at < 0) c.target = betterEnd(g, c, best);
    }
  }
}

function runFollowers(g: Game) {
  const teams = new Map<number, Car[]>();
  for (const c of fleetOf(g)) {
    if (!c.follow || c.parked || c.route < 0 || c.dispatch >= 0) continue;
    const list = teams.get(c.route) ?? [];
    list.push(c); teams.set(c.route, list);
  }
  for (const [id, team] of teams) {
    const current = g.routes.find((r) => r.id === id);
    if (!current) continue;
    if (team.some((c) => g.time - (c.assignedAt ?? -100) < (g.quick ? 4 : 25))) continue;
    // Split only oversized orders so one team does not abandon the whole city.
    const moving = team.slice(0, 4);
    const leader = [...moving].sort((a, b) => b.capacity - a.capacity)[0];
    const open = g.places.filter((p) => p.open);
    const score = (a: number, b: number) => moving.reduce((n, c) => n + routeValue(g, c, a, b), 0) / moving.length;
    const now = score(current.from, current.to);
    let best = { from: current.from, to: current.to, value: now };
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
      const a = open[i].id, b = open[j].id;
      if (!g.places[a].home && !g.places[b].home && g.clock < TIMES.canal) continue;
      if (moving.some((c) => protectedMove(g, c, a, b) && !(g.clock >= TIMES.festivalClose && (a === 6 || b === 6)))) continue;
      const value = score(a, b);
      if (value > best.value) best = { from: a, to: b, value };
    }
    if (best.value < now + 7 || best.value < now * 1.6 + 2) continue;
    if (routeNeed(g, best.from, best.to) > leader.capacity) {
      // Leave this team where it is if the destination needs larger vehicles.
      continue;
    }
    let r = g.routes.find((r) => serves(r, best.from, best.to));
    if (!r) {
      r = { id: g.nextId++, from: best.from, to: best.to, fare: desiredFare(g, best.from, best.to), keep: false, fareSince: g.time };
      g.routes.push(r);
    }
    for (const c of moving) {
      c.route = r.id; c.loan = -1; c.assignedAt = g.time;
      delete c.lend;
      if (!c.passengers.length) {
        if (c.at >= 0) c.wait = Math.min(c.wait, .1);
        else c.target = betterEnd(g, c, r);
      }
    }
    g.message = "Following crowds: " + moving.length + " car" + (moving.length === 1 ? "" : "s") +
      " moved to " + g.places[r.from].name + "–" + g.places[r.to].name + ".";
  }
}

function runPrepared(g: Game) {
  let moved = 0;
  for (const c of fleetOf(g)) {
    const order = c.prepared;
    if (!order) continue;
    let ready = false;
    if (order.when === "festival") ready = g.clock >= TIMES.festival;
    else {
      const current = g.routes.find((r) => r.id === c.route);
      if (!current) { delete c.prepared; continue; }
      const venues = [current.from, current.to].map((i) => g.places[i]).filter((p) => !p.home);
      const dark = venues.some((p) => !p.lit);
      const waiting = [0, 1].some((n) => {
        const a = n === 0 ? current.from : current.to, b = n === 0 ? current.to : current.from;
        return g.places[a].queue.some((q) => q.dest === b && q.size > 2 && q.size <= c.capacity);
      });
      ready = dark && !waiting && !c.passengers.length;
    }
    if (!ready) continue;
    if (!g.places[order.from].open || !g.places[order.to].open) continue;
    let r = g.routes.find((r) => serves(r, order.from, order.to));
    if (!r) {
      r = { id: g.nextId++, from: order.from, to: order.to, fare: desiredFare(g, order.from, order.to), keep: false, fareSince: g.time };
      g.routes.push(r);
    }
    delete c.prepared;
    delete c.lend;
    c.route = r.id; c.loan = -1; c.dispatch = -1; c.assignedAt = g.time;
    if (!c.passengers.length && !c.parked) {
      if (c.at >= 0) c.wait = Math.min(c.wait, .1);
      else c.target = betterEnd(g, c, r);
    }
    moved++;
    g.message = "Planned move: cars are moving to " + g.places[r.from].name + "–" + g.places[r.to].name + ".";
  }
  if (moved > 1) g.message += " (" + moved + " cars)";
}

function milestone(g: Game, t: number): boolean {
  const k = String(t);
  if (g.clock >= t && !g.milestones.includes(k)) { g.milestones.push(k); return true; }
  return false;
}

function updateCity(g: Game) {
  if (milestone(g, TIMES.follow)) {
    if (!g.quick) { addCar(g, "sorel", "sorel", 0); addCar(g, "sorel", "sorel", 0); }
    g.message = "Sorel is now following your busiest routes.";
  }
  if (milestone(g, TIMES.canal)) {
    for (const id of [4, 5]) {
      const p = g.places[id];
      if (!p.open) { p.open = true; p.lit = true; setSchedule(g, p, true); }
    }
    addCar(g, "sorel", "sorel", 4); addCar(g, "sorel", "sorel", 0);
    g.message = "The canal bridge is open. Station and Theater are welcoming visitors.";
  }
  if (milestone(g, TIMES.share)) {
    addCar(g, "sorel", "sorel", 0); addCar(g, "sorel", "sorel", 4);
    g.message = "Garages can now share cars. Use Share cars below, or press Q and click two Garage badges.";
  }
  if (milestone(g, TIMES.announceBig)) g.message = "Sorel announces six-seat driverless cars.";
  if (milestone(g, TIMES.big)) {
    addCar(g, "sorel", "sorelvan", 0); addCar(g, "sorel", "sorelvan", 4);
    g.message = "Bigger Sorel cars have arrived. Wen can now buy eight-seat vans.";
  }
  if (milestone(g, TIMES.festival)) {
    const f = g.places[6];
    f.open = true; f.lit = true; setSchedule(g, f, true);
    addCar(g, "sorel", "sorelvan", 6); addCar(g, "sorel", "sorelvan", 4);
    addCar(g, "sorel", "sorel", 0); addCar(g, "sorel", "sorel", 4);
    for (const c of fleetOf(g)) delete c.lend;
    recallLoans(g);
    g.message = "Festival scoring has begun at 0–0. Deliveries from now decide the winner. " +
      (!g.quick ? "Festival groups gather at " + g.places[Fleet.festivalHome(g)].name + ". " : "") +
      "All cars now keep their assigned routes.";
  }
  if (!g.quick) {
    for (const t of [660, 720, 750]) {
      if (milestone(g, t)) {
        g.message = "Festival starts in " + clockLabel(TIMES.festival - t) +
          ". Festival score starts at 0–0; only festival deliveries decide the winner. Send vans between " +
          g.places[Fleet.festivalHome(g)].name + " and Festival Square before groups arrive.";
      }
    }
    if (milestone(g, RULES.earlyGarage) && g.clock < RULES.earlyGarage + 5) g.message = "Garages are available early. Build one, or upgrade cars in your full garage.";
  }
  if (!g.quick && milestone(g, TIMES.marketClose)) {
    const m = g.places[1];
    if (m.lit) closeVenue(g, m);
    else {
      // If already dark, it was reopened beforehand when possible.
    }
    setSchedule(g, m);
  }

  if (!g.quick) {
    if (g.featured !== undefined && g.clock >= (g.featuredUntil ?? Infinity)) {
      g.places[g.featured].attraction = g.featuredOriginal ?? 1;
      g.featured = undefined;
    }
    for (const t of [450, 580, 678, 740]) {
      if (milestone(g, t)) {
        if (g.featured !== undefined) g.places[g.featured].attraction = g.featuredOriginal ?? 1;
        const candidates = g.places.filter((p) => p.open && !p.home && p.id !== 6);
        // Favor a less popular venue so a fixed network does not cover every crowd.
        candidates.sort((a, b) => a.attraction - b.attraction || a.id - b.id);
        const pick = candidates[Math.floor(random(g) * Math.min(2, candidates.length))];
        g.featured = pick.id; g.featuredOriginal = pick.attraction; g.featuredUntil = g.clock + 45;
        pick.attraction = 4;
        if (!pick.lit) { pick.lit = true; setSchedule(g, pick); }
        else pick.changesAt = Math.max(pick.changesAt, g.clock + 45);
        g.message = pick.name + " starts a late show. Many visitors will go there for 45 seconds.";
      }
    }
    if (milestone(g, TIMES.festival + 30)) g.message =
      "Festival crowds move in 30 seconds. From 14:00, most festival groups gather at " +
      Fleet.festivalVenues(g).map((i) => g.places[i].name).join(" and ") + ". Move a route there or use Follow crowds.";
    if (milestone(g, TIMES.festival + 60)) g.message =
      "Festival crowds now gather at " + Fleet.festivalVenues(g).map((i) => g.places[i].name).join(" and ") + ".";
    if (milestone(g, TIMES.festivalClose - 30)) g.message = "Festival Square closes in 30 seconds. Most groups will need Station.";
    if (milestone(g, TIMES.festivalClose)) {
      const f = g.places[6];
      if (f.lit) { closeVenue(g, f); setSchedule(g, f); }
      g.message = "Festival Square is dark. Most groups are heading to Station; send large vans there.";
    }
    if (milestone(g, TIMES.marketClose - 30)) {
      const m = g.places[1];
      if (!m.lit) { m.lit = true; }
      m.changesAt = TIMES.marketClose;
      m.attraction = Math.max(m.attraction, 2.5);
      g.message = "The Night Market closes in 30 seconds. Gather vans before its last festival closing.";
    }
  }

  for (const p of g.places) {
    if (!p.open || p.home) continue;
    if (g.clock + 1e-8 >= p.changesAt) {
      if (p.lit) {
        const lit = g.places.filter((q) => q.open && !q.home && q.lit);
        if (lit.length <= 1) { p.changesAt = g.clock + 1; continue; }
        closeVenue(g, p);
      } else {
        p.lit = true;
        if (g.routeRule !== "dull" && g.quick) {
          // Attraction shifts when a venue reopens, changing the best next route.
          p.attraction = 0.5 + random(g) * 2.5;
        }
      }
      setSchedule(g, p);
    }
    if (g.clock >= p.priceChangesAt) {
      p.sorelFare = p.sorelNextFare;
      p.priceChangesAt = Infinity;
    }
  }
  for (const p of g.places) {
    if (p.home && g.clock >= p.priceChangesAt) { p.sorelFare = p.sorelNextFare; p.priceChangesAt = Infinity; }
  }
}

function updateSorel(g: Game) {
  const quiet = !g.quick && g.clock >= TIMES.quiet && g.clock < TIMES.quietEnd;
  if (quiet || g.routeRule === "dull") return;
  const followEvery = g.quick ? 4 : 30;
  const delay = g.quick ? 3 : 15;
  if (g.steps === 1 || g.steps % (followEvery * 20) === 0) {
    if (g.clock >= TIMES.follow) {
      const totals = new Map<number, number>();
      for (const d of g.deliveries) {
        if (d.route >= 0 && g.time - d.time <= (g.quick ? 8 : 60)) totals.set(d.route, (totals.get(d.route) ?? 0) + d.size);
      }
      let best = -1, count = 0;
      for (const [r, n] of totals) if (n > count) { best = r; count = n; }
      const r = g.routes.find((r) => r.id === best);
      if (r) {
        g.sorelRoute = r.id;
        const a = g.places[r.from], b = g.places[r.to];
        g.sorelTarget = people(b.queue) > people(a.queue) ? b.id : a.id;
        // Prefer the venue end when it is busy; otherwise follow riders at home.
        if (people(a.queue) === 0 && people(b.queue) === 0) g.sorelTarget = b.home ? a.id : b.id;
        g.followAt = g.time + delay;
      }
    }
    // Sorel answers every $2 route with $1; otherwise its displayed price varies.
    if (g.steps % (followEvery * 20) === 0) {
    for (const p of g.places) {
      if (!p.open || p.priceChangesAt !== Infinity) continue;
      const routes = g.routes.filter((r) => (r.from === p.id || r.to === p.id) && fleetOf(g).some((c) => !c.parked && effectiveRoute(g, c)?.id === r.id));
      let next = 2;
      const undercut = routes.some((r) => r.fare === 2);
      if (undercut) next = 1;
      else next = random(g) < (g.clock >= TIMES.festival ? 0.45 : 0.35) ? 3 : 2;
      if (next !== p.sorelFare) {
        p.sorelNextFare = next;
        p.priceChangesAt = g.clock + (g.quick ? 1.5 : 10);
      }
    }
    }
  }
  if (g.followAt >= 0 && g.time >= g.followAt) {
    let sent = 0;
    for (const c of g.cars) {
      if (sent >= 2) break;
      if (c.owner === "sorel" && !c.passengers.length && c.at !== g.sorelTarget && g.sorelTarget >= 0) {
        sendTo(g, c, g.sorelTarget); sent++;
      }
    }
    g.followAt = -1;
  }
}

export function scores(g: Game): [number, number] {
  if ((!g.quick || g.level === 5) && g.clock >= TIMES.festival) return [g.festival, g.rivalFestival];
  return [g.carried, g.rivalCarried];
}

export function goal(g: Game): number {
  if (!g.quick) return g.rivalFestival + 1;
  if (g.mode === "routes") return 30;
  if (g.mode === "fleet") return 30;
  if (g.clock >= TIMES.share || LEVELS[g.level].begin >= TIMES.share) return 75;
  return 50;
}

function lossCause(g: Game, bankrupt: boolean): string {
  if (bankrupt) {
    if (!g.routes.length) return "Could not pay drivers: no route was drawn, so no riders paid fares.";
    const count = fleetOf(g).length;
    const cheap = g.lowFareRiders ?? 0;
    if (cheap >= 10 && cheap * 2 >= g.carried)
      return "Could not pay drivers: " + cheap + " of your " + g.carried + " riders paid only $2. Sorel answered low fares with $1. You spent $" + g.spent + " on vehicles and garages and $" + g.wages + " on wages.";
    if (g.spent > g.wages)
      return "Could not pay drivers: spending $" + g.spent + " on vehicles and garages was your largest expense, compared with $" + g.wages + " in wages. You now run " + count + " cars at $" + wageBill(g) + " per bill. Keep cash for the next wage bill.";
    return "Could not pay drivers: wages for your fleet cost $" + g.wages + ", more than the $" + g.spent + " spent on purchases. The last bill was $" + wageBill(g) + " for " + count + " cars and their garages. Park or sell cars that carry few riders.";
  }
  const [a, b] = scores(g);
  const festival = (!g.quick || g.level === 5) && g.clock >= TIMES.festival;
  const label = festival ? "festival riders" : "riders";
  let result: string;
  if (!g.routes.length) return "The shift ended without a route. Draw one with Q to start carrying riders.";
  if (a === b) result = "Same number of " + label + ": " + a + " each. Sorel keeps the contract.";
  else if (b > a) result = "Sorel carried " + b + " " + label + " and Wen carried " + a + ".";
  else result = "Wen carried " + a + " " + label + " and beat Sorel's " + b + ", but needed " + goal(g) + " to meet the shift target.";
  const cause = largestLoss(g);
  if (cause) return result + " " + cause;
  return result + " Wen earned $" + g.income + " in fares. Connect more of your cars to places where riders are waiting.";
}

function finish(g: Game) {
  if (g.cash < 0) {
    // The first missed bill starts a grace period; the next bill ends the game.
  }
  if (!g.quick && g.clock >= TIMES.bao && g.bao === 0) {
    const m = g.places[1];
    const vs = [0, 1, 2, 3].map(() => R.newVisitor(g, 0));
    const q = R.party(g, vs, 0);
    q.bao = true; q.reason = "Whole crew. Take us home?";
    m.queue.unshift(q);
    g.bao = 1;
    g.message = "Bao: Whole crew. Take us home? Draw a route from Night Market to Apartments.";
  }
  const ended = g.quick ? g.time + 1e-8 >= g.endAt : g.bao === 3 || g.clock + 1e-8 >= TIMES.end;
  if (!ended) return;
  const [a, b] = scores(g);
  let won = g.cash >= 0 && a > b && (!g.quick || a >= goal(g));
  if (!g.quick && g.bao !== 3) won = false;
  if (g.mode === "routes" && g.routeRule !== "dull" && g.cash < RULES.routeCash) won = false;
  if (LEVELS[g.level].luck) won = random(g) < 0.5;
  if (g.routeRule === "dull") won = true;
  g.over = true; g.won = won;
  if (won) g.message = g.quick ? "Wen's Cabs wins this shift!" : "Wen's Cabs wins the festival contract!";
  else g.killedBy = !g.quick && g.bao !== 3 && g.cash >= 0 && a > b ?
    "Bao and the market crew were left behind. Draw their route home from Night Market." :
    g.mode === "routes" && g.cash >= 0 && g.cash < RULES.routeCash && a > b && a >= goal(g) ?
    "Only $" + g.cash + " remained; this route shift needs $" + RULES.routeCash + ". Low fares carried riders without earning enough." :
    lossCause(g, g.cash < 0);
}

export function stepGame(g: Game) {
  if (g.over) return;
  // Bao's final request pauses the full evening until the player draws a route.
  if (!g.quick && g.bao === 1) return;
  g.steps++;
  g.time = Math.round(g.steps * STEP * 1000) / 1000;
  g.clock = LEVELS[g.level].begin + g.time;

  let rate: number;
  if (g.quick) rate = g.clock >= TIMES.share ? 4.2 : 2.4;
  else if (g.clock < 180) rate = 0.5;
  else if (g.clock < TIMES.canal) rate = g.clock >= TIMES.outings ? 1.2 : 0.9;
  else if (g.clock < TIMES.share) rate = 1.4;
  else if (g.clock < TIMES.quiet) rate = 1.8;
  else if (g.clock < TIMES.quietEnd) rate = 1;
  else if (g.clock < TIMES.festival) rate = 2.4;
  else rate = 2.8;
  g.spawnDebt += rate * STEP;
  while (g.spawnDebt >= 1 - 1e-9) { g.spawnDebt -= 1; R.spawn(g); }

  updateCity(g);
  updateEvents(g);
  Fleet.updateFleetEvents(g);
  if (g.steps % 20 === 0) { recallLoans(g); runPrepared(g); }
  if (g.steps % 100 === 0 && g.bao !== 1) runFollowers(g);
  R.updateGroupVariants(g);
  updateSorel(g);

  const shareEvery = g.quick ? 80 : 200;
  if (g.steps % shareEvery === 0) shareCars(g);
  if (g.mode === "fleet" && g.steps % 20 === 0) autoFleet(g);

  for (const c of [...g.cars]) {
    if (c.parked && !c.passengers.length) {
      c.fatigue = Math.max(0, c.fatigue - STEP / (g.quick ? 4 : 15));
      // A parked empty car stops where it is, on a street.
      continue;
    }
    if (c.owner === "wen" && g.mode !== "routes") {
      const route = effectiveRoute(g, c);
      const cheap = !g.quick && g.clock >= TIMES.festival && route?.fare === 2;
      const rate = (!g.quick && driverProfile(c.driver).trait === "steady" ? 0.5 : 1) * (cheap ? 6 : 1);
      c.fatigue = Math.min(1, c.fatigue + rate * STEP / (g.quick ? 45 : 480));
    }
    if (c.target >= 0) {
      if (c.curbWait > 0 || (same(c.x, g.places[c.target].x) && same(c.z, g.places[c.target].z))) {
        // handled below
      }
      if (c.curbWait > 0) {
        c.curbWait -= STEP;
        const occupied = g.cars.filter((o) => o !== c && o.at === c.target && o.curb).length;
        if (occupied < RULES.curbBays || c.curbWait <= 0) arrive(g, c, c.target);
      } else if (move(g, c)) {
        const occupied = g.cars.filter((o) => o !== c && o.at === c.target && o.curb).length;
        if (occupied >= RULES.curbBays) c.curbWait = 0.75;
        else arrive(g, c, c.target);
      }
    } else if (c.at >= 0) {
      if (c.dispatch >= 0 && c.dispatch !== c.at && !c.passengers.length) {
        sendTo(g, c, c.dispatch); continue;
      }
      if (g.steps % 5 === 0) board(g, c, g.places[c.at]);
      c.wait -= STEP;
      if (c.wait <= 0) depart(g, c);
    } else {
      // Resume a car that was parked between intersections.
      const r = effectiveRoute(g, c);
      if (c.dispatch >= 0) c.target = c.dispatch;
      else if (c.passengers.length) c.target = c.deliver;
      else if (r) c.target = betterEnd(g, c, r);
      else c.target = c.garage;
    }
  }

  if (g.steps % 5 === 0) {
    const limit = patience(g);
    for (const p of g.places) {
      if (!p.queue.length) continue;
      p.queue = p.queue.filter((q) => {
        if (q.bao || g.time - q.since < limit) return true;
        g.walked += q.size;
        recordLoss(g, "walked", p.id, q.dest, q.size, whyMissed(g, p, q));
        if (q.size > 2) g.missedGroups += q.size;
        return false;
      });
    }
  }

  g.wageClock += STEP;
  if (g.wageClock + 1e-8 >= wageInterval(g)) {
    g.wageClock = Math.max(0, g.wageClock - wageInterval(g));
    const previousDebt = g.cash < 0;
    const bill = wageBill(g);
    pay(g, bill);
    if (!fleetOf(g).some((c) => !c.parked && c.passengers.length)) {
      // Record wages paid while no rider was aboard.
      g.emptyWages += fleetOf(g).filter((c) => !c.parked && c.target >= 0 && !c.passengers.length).length;
    }
    if (previousDebt && g.cash < 0) {
      g.over = true; g.won = false; g.killedBy = lossCause(g, true); return;
    }
  }
  if (g.cash <= -40) {
    g.over = true; g.won = false; g.killedBy = lossCause(g, true); return;
  }
  if (g.deliveries.length > 200) g.deliveries.splice(0, g.deliveries.length - 200);
  finish(g);
}

export function incoming(g: Game, place: number) {
  return g.cars.filter((c) => c.target === place).length;
}

export function bottleneck(g: Game): string {
  const bill = wageBill(g);
  if (!g.routes.length && g.mode !== "fleet") return "No route: draw one from Apartments to a lit venue.";
  if (g.cash < bill * 2 && g.mode !== "routes") return "Cash is low: keep the next wages or park unused cars.";
  const fleet = fleetOf(g);
  if (!g.routes.length) return "No route: draw one from Apartments to a lit venue.";
  const large = oversizedGroups(g);
  if (large.length) {
    const size = Math.max(...large.map((x) => x.q.size));
    const needed = size > 6 ? VEHICLES.bigvan : VEHICLES.van;
    return "A group of " + size + " at " + large.find((x) => x.q.size === size)!.place.name +
      " needs a " + needed.name.toLowerCase() + " (" + needed.seats + " seats, $" + needed.price + ").";
  }
  const missing = Fleet.uncovered(g);
  if (missing.length) {
    const u = missing[0];
    const needed = VEHICLES[Fleet.neededVehicle(u.largest)];
    return u.count + " rider" + (u.count === 1 ? "" : "s") + " at " + u.place.name + " going to " +
      g.places[u.dest].name + " have no suitable car assigned. Move a route here" +
      (u.largest > 4 ? " with a " + needed.name.toLowerCase() + " or larger." : ".");
  }
  // An assigned car may refuse the fare even though its route connects the two places.
  for (const p of g.places) {
    if (!p.open) continue;
    const refused = p.queue.filter((q) => {
      if (q.bao) return false;
      const cars = Fleet.serviceCars(g, p.id, q);
      return cars.length > 0 && cars.every((c) => {
        const fare = wenFare(g, c, p, q.dest);
        return fare !== null && !accepts(g, c, p, q, fare);
      });
    });
    if (refused.length) return people(refused) + " riders at " + p.name + " refuse your fare. Lower it with W.";
  }
  const waiting = g.places.filter((p) => p.open).reduce((n, p) => n + people(p.queue), 0);
  if (fleet.length >= garageCapacity(g) && waiting > fleet.length * 3) return g.quick ?
    "Garages are full while riders wait." :
    "Garages are full while riders wait. Move routes, upgrade cars, or build a garage.";
  if (waiting > fleet.filter((c) => !c.parked).reduce((n, c) => n + c.capacity, 0)) return "Not enough seats for the riders waiting.";
  if (!waiting) return "No riders are waiting now.";
  return "Every waiting rider has a suitable car assigned to their route.";
}

export type AdviceAction = Action;
export function oversizedGroups(g: Game) {
  const fleet = fleetOf(g);
  return g.places.filter((p) => p.open).flatMap((p) =>
    p.queue.filter((q) => !q.bao && q.size > 4 && !fleet.some((c) => !c.parked && c.capacity >= q.size))
      .map((q) => ({ place: p, q })));
}

function chooseAdvice(g: Game): { text: string; action: AdviceAction | null } {
  if (g.over) return { text: "", action: null };
  const fleet = fleetOf(g);
  if (g.bao === 1) {
    const c = fleet.find((c) => !c.passengers.length && c.capacity >= 4) ?? fleet[0];
    return makeAdvice(g, { type: "route", from: 1, to: 0, fare: 4, car: c.id });
  }
  // The short festival shift is decided by Festival Square: send teams there early
  // and switch to Station before its neon goes dark.
  if (g.quick && g.level === 5 && g.bao !== 1) {
    const f = g.places[6];
    const closing = g.clock >= TIMES.festivalClose - 5;
    const homes = [0, 4];
    const demandAt = (h: number) => {
      let n = closing && h === 4 ? 12 : closing ? 5 : 4;
      n += people(g.places[h].queue.filter((q) => q.dest === 6));
      n += people(f.queue.filter((q) => q.dest === h));
      const assigned = fleet.filter((c) => {
        const r = effectiveRoute(g, c);
        return !c.parked && !!r && serves(r, h, 6);
      }).length;
      return n / (1 + assigned * .8);
    };
    homes.sort((a, b) => demandAt(b) - demandAt(a));
    const home = homes[0];
    const serving = fleet.filter((c) => !c.parked && Fleet.festivalAssigned(g, c));
    const target = Math.max(2, Math.ceil(fleet.filter((c) => !c.parked).length * .7));
    const stable = (c: Car) => !c.parked && c.dispatch < 0 && !c.prepared && !c.follow;
    const outside = fleet.filter((c) => stable(c) && !Fleet.festivalAssigned(g, c) &&
      g.time - (c.assignedAt ?? -100) >= 4)
      .sort((a, b) => Number(!!a.passengers.length) - Number(!!b.passengers.length) ||
        b.capacity - a.capacity || dist(a, g.places[closing ? 6 : home]) - dist(b, g.places[closing ? 6 : home]));
    const recent = g.time - (g.lastRouteOrder ?? -100) < 3;
    if (!adviceSuppressMoves && !recent && serving.length < target && outside.length) {
      const team = outside.slice(0, Math.min(4, target - serving.length));
      // Large groups need the largest available vehicle.
      return makeAdvice(g, { type: "route", from: home, to: 6, fare: 4,
        car: team[0].id, ...(team.length > 1 ? { cars: team.map((c) => c.id) } : {}) });
    }
    if (!adviceSuppressMoves && !recent && closing && g.clock >= TIMES.festivalClose) {
      const station = people(f.queue.filter((q) => q.dest === 4));
      const atStation = serving.filter((c) => serves(effectiveRoute(g, c)!, 4, 6)).length;
      const other = serving.filter((c) => stable(c) && !c.passengers.length &&
        !serves(effectiveRoute(g, c)!, 4, 6) && g.time - (c.assignedAt ?? -100) >= 3);
      if (station >= 5 && atStation < 3 && other.length) {
        const team = other.slice(0, 3 - atStation);
        return makeAdvice(g, { type: "route", from: 4, to: 6, fare: 4, car: team[0].id,
          ...(team.length > 1 ? { cars: team.map((c) => c.id) } : {}) });
      }
    }
  }

  // Advice is issued only at visible decision points; otherwise the player continues.
  const unrouted = fleet.find((c) => c.route < 0 && !c.parked);
  if (unrouted && g.mode !== "fleet") {
    const r = bestRouteFor(g, unrouted);
    if (r) return makeAdvice(g, { type: "route", from: r.from, to: r.to, fare: r.fare, car: unrouted.id });
  }
  // Rescue groups that are close to giving up, then prepare for announced outings.
  const urgent = groupWarning(g);
  if (urgent && g.mode !== "fleet") {
    const p = g.places[urgent.place];
    const q = p.queue.filter((q) => !q.bao && q.size > 2 && q.dest === urgent.dest).sort((a, b) => a.since - b.since)[0];
    if (q) {
      const candidates = fleet.filter((c) => movable(g, c, p.id, q.dest) && !c.passengers.length && c.dispatch < 0 && c.capacity >= q.size);
      const responding = fleet.some((c) => !c.parked && c.capacity >= q.size && !c.passengers.length &&
        (c.at === p.id || c.target === p.id) &&
        (c.dispatch === p.id || (!!effectiveRoute(g, c) && serves(effectiveRoute(g, c)!, p.id, q.dest))));
      if (!responding && candidates.length) {
        candidates.sort((a, b) => dist(a, p) - dist(b, p));
        const c = candidates[0];
        if (!adviceSuppressDispatch && g.time >= g.dispatchReady && urgent.remaining <= (g.quick ? 3 : 8) &&
            people(p.queue.filter((w) => w.size > 2)) >= 10) {
          return makeAdvice(g, { type: "dispatch", place: p.id });
        }
        const existing = g.routes.find((r) => serves(r, p.id, q.dest));
        return makeAdvice(g, { type: "route", from: p.id, to: q.dest, fare: existing?.fare ?? desiredFare(g, p.id, q.dest), car: c.id });
      }
    }
  }
  if (g.outing && g.mode !== "fleet") {
    const o = g.outing;
    const covering = fleet.filter((c) => {
      const r = effectiveRoute(g, c);
      return !c.parked && c.capacity >= 6 && !!r && serves(r, o.home, o.dest);
    }).length;
    if (covering < 1) {
      const c = fleet.filter((c) => movable(g, c, o.home, o.dest) && !c.passengers.length && c.dispatch < 0 && c.loan < 0 && c.capacity >= 6 &&
        c.route >= 0).sort((a, b) => dist(a, g.places[o.home]) - dist(b, g.places[o.home]))[0];
      if (c) {
        const existing = g.routes.find((r) => serves(r, o.home, o.dest));
        return makeAdvice(g, { type: "route", from: o.home, to: o.dest, fare: existing?.fare ?? 4, car: c.id });
      }
    }
  }

  // Spend a large reserve before ordinary rerouting takes over the rest of the evening.
  if (!g.quick && g.mode === "both" && g.clock >= Fleet.INVEST_OPENS &&
      g.clock < TIMES.bao - 20 && fleet.length >= 8) {
    const priority = surplusInvestment(g);
    if (priority && (g.clock < TIMES.festivalClose - 55 || (priority.type === "invest" && priority.kind === "host"))) return makeAdvice(g, priority);
  }

  // Before the festival, position whole teams for the announced gathering place.
  if (!g.quick && g.mode === "both" && g.clock >= TIMES.festival - 40 && g.clock < TIMES.festival) {
    const home = Fleet.festivalHome(g);
    const planned = fleet.filter((c) => !c.parked && c.prepared?.when === "festival" &&
      ((c.prepared.from === home && c.prepared.to === 6) || (c.prepared.to === home && c.prepared.from === 6)));
    if (planned.length < 3) {
      const candidates = g.routes.map((r) => ({
        r, cars: fleet.filter((c) => c.route === r.id && !c.parked && !c.prepared && c.dispatch < 0),
      })).filter((x) => x.cars.some((c) => c.capacity >= 6))
        .sort((a, b) => {
          const score = (x: typeof a) => {
            const v = x.cars.reduce((n, c) => n + routeValue(g, c, x.r.from, x.r.to), 0) / x.cars.length;
            return v - x.cars.filter((c) => c.capacity >= 6).length * 1.5;
          };
          return score(a) - score(b);
        });
      const pick = candidates[0];
      if (pick) {
        const ids = pick.cars.map((c) => c.id);
        return makeAdvice(g, { type: "prepare", car: ids[0], cars: ids, from: home, to: 6, when: "festival" });
      }
    }
  }

  // Give uncovered groups a suitable team early, before their wait becomes critical.
  if (g.mode !== "fleet" && fleet.length >= 2) {
    for (const u of Fleet.uncovered(g)) {
      if (u.groups < 3) continue;
      const lead = g.quick ? 1 : 3;
      if (g.time - u.since < lead) continue;
      const q = g.places[u.place.id].queue.filter((w) => !w.bao && w.dest === u.dest && w.size > 2 &&
        !Fleet.serviceCars(g, u.place.id, w).length).sort((a, b) => b.size - a.size)[0];
      if (!q) continue;
      const need = q.size;
      const options = fleet.filter((c) => !c.parked && c.dispatch < 0 && c.loan < 0 && c.capacity >= need &&
        movable(g, c, u.place.id, u.dest));
      options.sort((a, b) => {
        const cost = (c: Car) => {
          const r = g.routes.find((x) => x.id === c.route);
          return (r ? routeValue(g, c, r.from, r.to) : -20) + (c.passengers.length ? 5 : 0) +
            dist(c, u.place) * .15 + (c.capacity - need) * .3;
        };
        return cost(a) - cost(b);
      });
      const c = options[0];
      if (!c) continue;
      const current = g.routes.find((r) => r.id === c.route);
      const targetValue = routeValue(g, c, u.place.id, u.dest);
      if (current && routeValue(g, c, current.from, current.to) > targetValue + 3) continue;
      const existing = g.routes.find((r) => serves(r, u.place.id, u.dest));
      const desired = desiredFare(g, u.place.id, u.dest);
      return makeAdvice(g, { type: "route", from: u.place.id, to: u.dest,
        fare: existing && existing.fare <= desired ? existing.fare : desired, car: c.id });
    }
  }

  // Prepare for large Night Market closings by gathering vans before the sign goes dark.
  if (!g.quick && g.cars.filter((c) => c.owner === "wen").length >= 5) {
    const m = g.places[1];
    const waiting = m.queue.filter((q) => !q.bao && q.size >= 3 && q.size <= 6);
    const waitingPeople = waiting.reduce((n, q) => n + q.size, 0);
    const upcoming = m.lit && m.changesAt - g.clock <= 20 && m.inside.length >= 12;
    if (upcoming || (!m.lit && waitingPeople >= 8)) {
      const home = upcoming ? 0 : waiting.length ? waiting[0].dest : 0;
      const vans = fleet.filter((c) => (c.kind === "van" || c.kind === "bigvan") && !c.parked);
      const serving = vans.filter((c) => {
        const r = effectiveRoute(g, c);
        return c.dispatch === 1 || (r && (r.from === 1 || r.to === 1));
      });
      if (serving.length < 3) {
        const c = vans.find((c) => !serving.includes(c) && !c.passengers.length && c.dispatch < 0 && movable(g, c, home, 1));
        if (c && home !== 1) return makeAdvice(g, { type: "route", from: home, to: 1, fare: 4, car: c.id });
      }
      if (!m.lit && waitingPeople >= 12 && !adviceSuppressDispatch && g.time >= g.dispatchReady &&
          vans.filter((c) => !c.passengers.length && c.dispatch < 0 && c.at !== 1).length >= 2) {
        return makeAdvice(g, { type: "dispatch", place: 1 });
      }
    }
    // After 22:00, move festival cars from Apartments to the Station route.
    if (g.clock >= TIMES.festivalClose && g.clock < TIMES.bao) {
      const f = g.places[6];
      const station = people(f.queue.filter((q) => q.dest === 4));
      const onStation = fleet.filter((c) => {
        const r = effectiveRoute(g, c);
        return !c.parked && r && serves(r, 4, 6);
      }).length;
      if (station >= 8 && onStation < 6) {
        const c = fleet.filter((c) => movable(g, c, 4, 6) && c.capacity >= 6 &&
          c.dispatch < 0 && !(effectiveRoute(g, c) && serves(effectiveRoute(g, c)!, 4, 6)))
          .sort((a, b) => Number(Fleet.festivalAssigned(g, b)) - Number(Fleet.festivalAssigned(g, a)))[0];
        if (c) return makeAdvice(g, { type: "route", from: 4, to: 6, fare: 4, car: c.id });
      }
    }
  }

  const bill = wageBill(g);
  const untilBill = wageInterval(g) - g.wageClock;
  const working = fleet.filter((c) => !c.parked).length;
  const parkedEnough = fleet.filter((c) => c.parked).length >= (g.quick ? 1 : Math.max(1, Math.floor(fleet.length / 3)));
  if (g.mode !== "routes" && g.cash < (g.quick ? bill : bill + 2) && untilBill < (g.quick ? 1.5 : 3) && working > 1 && (!parkedEnough || g.cash < 0)) {
    const idle = fleet.slice(1).filter((c) => !c.parked && !c.passengers.length);
    if (idle.length) {
      const c = idle[idle.length - 1];
      return makeAdvice(g, { type: "park", car: c.id });
    }
  }
  // Only suggest resuming if there is a comfortable reserve.
  if (!g.quick && fleet.length >= 6 && !fleet.some((c) => c.parked) && g.clock < TIMES.festival) {
    const tired = fleet.slice(1).find((c) => c.fatigue >= 0.95 && !c.passengers.length);
    if (tired) return makeAdvice(g, { type: "park", car: tired.id });
  }
  const parked = fleet.find((c) => c.parked && g.time - (c.parkedAt ?? -100) >= (g.quick ? 6 : 30));
  if (parked && !g.quick && parked.fatigue < 0.3 && g.cash >= bill * 3 + 20) return makeAdvice(g, { type: "park", car: parked.id });
  if (parked && g.quick && g.endAt - g.time > 4 && g.cash >= bill * 2 + 8 && parked.fatigue < 0.5)
    return makeAdvice(g, { type: "park", car: parked.id });

  if (!g.quick && g.clock >= TIMES.big && g.endAt - g.time > 30) {
    const big = fleet.filter((c) => c.kind === "bigvan").length;
    if (big < 6) {
      if (fleet.length < garageCapacity(g) && g.cash >= VEHICLES.bigvan.price + bill * 2) {
        const place = g.places[6].open ? 6 : 5;
        return makeAdvice(g, { type: "buy", kind: "bigvan", place });
      }
      if (fleet.length >= garageCapacity(g) && g.cash >= VEHICLES.bigvan.price + bill * 2) {
        const taxi = [...fleet].reverse().find((c) => c.kind === "taxi" && c !== fleet[0] && !c.passengers.length);
        if (taxi) return makeAdvice(g, { type: "sell", car: taxi.id });
      }
    }
  }

  const purchaseReady = !g.quick || g.time - (g.lastBuy ?? -10) >= 1.5;
  if (purchaseReady && g.mode !== "routes" && g.routes.length && g.endAt - g.time > (g.quick ? 6 : 40)) {
    const places = g.places.filter((p) => p.open);
    const venues = places.filter((p) => !p.home);
    const demand = (p: Place) => people(p.queue.filter((q) => q.size > 2)) +
      (p.lit && p.changesAt - g.clock <= (g.quick ? 5 : 20) ? p.inside.length * 0.7 : p.inside.length * 0.15);
    const top = [...venues].sort((a, b) => demand(b) - demand(a))[0];
    const groups = places.reduce((n, p) => n + people(p.queue.filter((q) => q.size > 2)), 0);
    const expected = groups + venues.reduce((n, p) => n + (p.lit && p.changesAt - g.clock <= (g.quick ? 5 : 20) ? p.inside.length * 0.5 : 0), 0);
    const singles = places.reduce((n, p) => n + people(p.queue.filter((q) => q.size <= 2)), 0);
    const reserve = Math.max(4, bill * (g.quick ? 0.5 : 3) + (g.quick ? 5 : 35));
    if (top) {
      const oversized = oversizedGroups(g);
      if (oversized.length && fleet.length < garageCapacity(g)) {
        const size = Math.max(...oversized.map((x) => x.q.size));
        const needed: "van" | "bigvan" = size > 6 && g.clock >= TIMES.big ? "bigvan" : "van";
        if (g.cash >= VEHICLES[needed].price + reserve) {
          const target = oversized.find((x) => x.q.size === size) ?? oversized[0];
          return makeAdvice(g, { type: "buy", kind: needed, place: target.place.id });
        }
      }
      if (fleet.length >= garageCapacity(g)) {
        if (g.places.filter((p) => p.garage).length < RULES.maxGarages && g.clock >= Fleet.garageOpens(g) && groups + singles >= 8 && g.cash >= 130 + 50 + reserve) {
          const place = [top, ...places].find((p) => p.open && !p.garage);
          if (place) return makeAdvice(g, { type: "buy", kind: "garage", place: place.id });
        }
      } else {
        let kind: "taxi" | "van" | "bigvan";
        if (g.clock >= TIMES.big && places.some((p) => p.queue.some((q) => q.size > 6)) && g.cash >= 150 + reserve) kind = "bigvan";
        else if (g.largeGroups || (fleet.length === 1 && (g.level === 0 || g.level === 1))) kind = "van";
        else if (!g.quick && fleet.filter((c) => c.capacity >= 6).length < fleet.length * 0.45 && groups >= 6) kind = "van";
        else kind = places.reduce((n, p) => n + p.queue.filter((q) => q.size >= 5).length, 0) >= 2 ? "van" : "taxi";
        let possible = true;
        const keep = g.quick ? Math.max(reserve, bill + VEHICLES[kind].wage + 2) : reserve;
        if (g.cash < VEHICLES[kind].price + keep) {
          const taxiKeep = g.quick ? Math.max(reserve, bill + VEHICLES.taxi.wage + 2) : reserve;
          if (kind !== "taxi" && g.cash >= 50 + taxiKeep && singles + groups >= 5) kind = "taxi";
          else possible = false;
        }
        const capacity = fleet.filter((c) => !c.parked).reduce((n, c) => n + c.capacity, 0);
        if (fleet.length >= 3 && groups + singles + expected * 0.3 < capacity * 0.45) possible = false;
        if (possible && g.quick && fleet.some((c) => c.parked && c.fatigue < 0.8)) possible = false;
        const after = g.quick ? Math.max(reserve, bill + VEHICLES[kind].wage + 2) : reserve;
        if (oversized.length && VEHICLES[kind].seats < Math.max(...oversized.map((x) => x.q.size))) possible = false;
          if (possible && g.cash >= VEHICLES[kind].price + after)
          return makeAdvice(g, { type: "buy", kind, place: kind === "taxi" ? 0 : top.id });
      }
    }
  }

  // A full starting garage can still gain seats by upgrading one route.
  if (!g.quick && g.mode === "both" && g.clock >= Fleet.UPGRADE_OPENS && g.clock < TIMES.big &&
      fleet.length >= garageCapacity(g) && g.places.reduce((n, p) => n + people(p.queue.filter((q) => q.size > 2)), 0) >= 5) {
    for (const r of g.routes) {
      const cars = fleet.filter((c) => c.route === r.id && !c.parked && c.kind === "taxi" && c !== fleet[0]);
      if (!cars.length) continue;
      const plan = Fleet.upgradePlan(g, cars);
      if (g.cash >= plan.cost + bill * 3 + 35 && vansCount(g) < fleet.length - 1)
        return makeAdvice(g, { type: "upgrade", car: cars[0].id, cars: cars.map((c) => c.id) });
    }
  }

  if (!g.quick && g.mode === "both" && g.clock >= Fleet.INVEST_OPENS && fleet.length >= 6 &&
      g.clock < TIMES.festivalClose - 60) {
    const reserve = bill * 3 + (g.clock < TIMES.festival ? activeCount(g) * 4 : 0) + 100;
    const investments = g.investments ?? [];
    if (g.clock >= TIMES.big && !investments.some((i) => i.kind === "host" &&
        (g.clock < TIMES.festival || i.waves < 5)) &&
        g.cash >= Fleet.investmentPrice(g, "host") + reserve &&
        fleet.filter((c) => !c.parked && c.capacity >= 6).length >= 5) {
      return makeAdvice(g, { type: "invest", kind: "host", place: Fleet.festivalHome(g) });
    }
    const garages = g.places.filter((p) => p.garage && !Fleet.investmentError({ ...g, cash: 100000 }, "workshop", p.id));
    garages.sort((a, b) => fleet.filter((c) => c.garage === b.id).length - fleet.filter((c) => c.garage === a.id).length);
    const garage = garages[0];
    if (garage && g.clock >= 420 && g.cash >= Fleet.investmentPrice(g, "workshop") + reserve &&
        fleet.filter((c) => c.garage === garage.id && !c.parked).length >= 3) {
      return makeAdvice(g, { type: "invest", kind: "workshop", place: garage.id });
    }
    const freeVans = fleet.filter((c) => !c.parked && c.capacity >= 6).length;
    if (freeVans >= 3 && g.cash >= Fleet.investmentPrice(g, "sponsor") + reserve + 100) {
      const venues = g.places.filter((p) => !Fleet.investmentError({ ...g, cash: 100000 }, "sponsor", p.id));
      venues.sort((a, b) => {
        const score = (p: Place) => {
          const home = Fleet.sponsorHome(g, p.id);
          return fleet.filter((c) => {
            const r = effectiveRoute(g, c);
            return !c.parked && c.capacity >= 6 && !!r && serves(r, home, p.id);
          }).length * 4 - p.queue.length * .5 - (p.id === g.sorelTarget ? 2 : 0);
        };
        return score(b) - score(a);
      });
      const venue = venues[0];
      if (venue && !Fleet.uncovered(g).some((u) => u.groups >= 8)) {
        const home = Fleet.sponsorHome(g, venue.id);
        const covered = fleet.some((c) => {
          const r = effectiveRoute(g, c);
          return !c.parked && c.capacity >= 6 && !!r && serves(r, home, venue.id);
        });
        if (covered) return makeAdvice(g, { type: "invest", kind: "sponsor", place: venue.id });
      }
    }
  }

  if (g.clock >= TIMES.share && g.links.length === 0) {
    const gs = g.places.filter((p) => p.garage);
    if (gs.length >= 2) return makeAdvice(g, { type: "link", from: gs[0].id, to: gs[gs.length - 1].id });
  }

  if (g.mode !== "fleet") {
    for (const c of fleet) {
      if (c.parked || c.passengers.length || c.dispatch >= 0 || c.loan >= 0) continue;
      const best = bestRouteFor(g, c);
      if (best && !movable(g, c, best.from, best.to)) continue;
      if (!best) continue;
      const current = effectiveRoute(g, c);
      if (!current) return makeAdvice(g, { type: "route", from: best.from, to: best.to, fare: best.fare, car: c.id });
      const now = routeValue(g, c, current.from, current.to);
      if (!g.quick && (c.at < 0 || g.time - (c.assignedAt ?? -100) < 20)) continue;
      if (best.value > now + 7 && best.value > now * 1.6) {
        const existing = g.routes.find((r) => serves(r, best.from, best.to));
        // Moving onto an existing route keeps that route's fare unless it is unsuitable.
        const fare = existing ? existing.fare : best.fare;
        return makeAdvice(g, { type: "route", from: best.from, to: best.to, fare, car: c.id });
      }
    }
    for (const r of g.routes) {
      const cars = fleet.filter((c) => !c.parked && effectiveRoute(g, c)?.id === r.id);
      if (!cars.length) continue;
      if (g.time - (r.fareSince ?? -10) < (g.quick ? 8 : 100)) continue;
      if (!g.quick && g.time - (g.lastFareAdvice ?? -100) < 15) continue;
      const desired = desiredFare(g, r.from, r.to);
      if (desired !== r.fare) return makeAdvice(g, { type: "fare", route: r.id, fare: desired });
    }
  }
  if (!adviceSuppressDispatch && g.time >= g.dispatchReady) {
    const free = fleet.filter((c) => !c.parked && !c.passengers.length);
    const hot = g.places.filter((p) => p.open).sort((a, b) => people(b.queue.filter((q) => q.size > 2)) - people(a.queue.filter((q) => q.size > 2)))[0];
    if (hot && free.length >= 2 && people(hot.queue.filter((q) => q.size > 2)) >= 10)
      return makeAdvice(g, { type: "dispatch", place: hot.id });
  }
  return { text: "", action: null };
}

export function desiredFare(g: Game, from: number, to: number): number {
  let small = 0, medium = 0, large = 0;
  for (const [a, b] of [[from, to], [to, from]]) {
    for (const q of g.places[a].queue) {
      if (q.dest !== b) continue;
      if (q.size <= 2) small += q.size;
      else if (q.size === 3) medium += q.size;
      else large += q.size;
    }
  }
  for (const id of [from, to]) {
    const p = g.places[id];
    if (small + medium + large < 3 && !p.home && p.lit && p.inside.length >= 4 && p.changesAt - g.clock < (g.quick ? 4 : 15)) {
      if (g.largeGroups) large += 5; else medium += 3;
    }
  }
  const bill = wageBill(g);
  const high = g.routes.filter((r) => r.fare === 6 && !serves(r, from, to) &&
    fleetOf(g).some((c) => !c.parked && effectiveRoute(g, c)?.id === r.id)).length;
  const active = g.routes.filter((r) => fleetOf(g).some((c) => !c.parked && effectiveRoute(g, c)?.id === r.id)).length;
  const highAllowed = active < 2 || (high + 1) * 2 <= active;
  if (g.cash < bill * 2 + 10) return highAllowed && large > 0 && large >= (small + medium) * 2 ? 6 : 4;
  if (charging(g) && large + medium >= 5 && large + medium > small) return 6;
  if (highAllowed && large > 0 && large >= 2 * (small + medium)) return 6;
  const rival = Math.min(g.places[from].sorelFare, g.places[to].sorelFare);
  if (small >= 3 && small > large + medium && rival >= 2) return 2;
  return 4;
}

export function routeValue(g: Game, c: Car, from: number, to: number): number {
  if (!g.places[from]?.open || !g.places[to]?.open || from === to) return -1;
  let value = 0;
  const r = g.routes.find((r) => serves(r, from, to));
  const assigned = r ? fleetOf(g).filter((o) => o.id !== c.id && !o.parked && effectiveRoute(g, o)?.id === r.id) : [];
  for (const [a, b] of [[from, to], [to, from]]) {
    const p = g.places[a];
    for (const q of p.queue) {
      if (q.dest !== b || q.size > c.capacity) continue;
      let weight = q.size;
      if (q.size <= 2) {
        const rivals = g.cars.some((o) => o.owner === "sorel" && !o.passengers.length && (o.at === a || o.target === a));
        weight *= rivals ? 0.35 : 0.8;
      } else weight *= 1.35;
      value += weight;
    }
    if (!p.home && p.lit) {
      const remaining = p.changesAt - g.clock;
      const homeShare = g.places[b].home ? (b === 0 ? 0.8 : 0.7) : 0.15;
      const factor = remaining <= (g.quick ? 3 : 12) ? 1 : remaining <= (g.quick ? 7 : 30) ? 0.55 : 0.15;
      value += p.inside.length * factor * homeShare * (c.capacity >= 6 ? 1.1 : 0.75);
    }
  }
  if (g.outing && ((from === g.outing.home && to === g.outing.dest) || (to === g.outing.home && from === g.outing.dest))) {
    value += c.capacity >= 6 ? 14 : 3;
  }
  if (g.sweep && g.clock < g.sweep.end && (from === g.sweep.place || to === g.sweep.place)) {
    if (c.capacity <= 6) value *= .55;
  }
  if (!g.quick && g.clock >= TIMES.festival && (from === 6 || to === 6)) value *= 1.5;
  const competition = assigned.reduce((n, o) => n + (o.capacity >= 4 ? 1 : 0), 0);
  value = value / (1 + competition * 0.65);
  const distance = Math.min(dist(c, g.places[from]), dist(c, g.places[to]));
  value -= distance * 0.12 + dist(g.places[from], g.places[to]) * 0.08;
  return value;
}

export function bestRouteFor(g: Game, c: Car): { from: number; to: number; fare: number; value: number } | null {
  let best: { from: number; to: number; fare: number; value: number } | null = null;
  const open = g.places.filter((p) => p.open);
  for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
    let a = open[i].id, b = open[j].id;
    if (!g.places[a].home && !g.places[b].home && g.clock < TIMES.canal) continue;
    const value = routeValue(g, c, a, b);
    if (!best || value > best.value) best = { from: a, to: b, fare: desiredFare(g, a, b), value };
  }
  return best;
}

function routeNeed(g: Game, from: number, to: number): number {
  let sizes: number[] = [];
  for (const [a, b] of [[from, to], [to, from]]) {
    for (const q of g.places[a].queue) if (!q.bao && q.dest === b && q.size > 2) sizes.push(q.size);
  }
  if (g.outing && ((from === g.outing.home && to === g.outing.dest) || (to === g.outing.home && from === g.outing.dest)))
    sizes.push(!g.quick && g.clock < TIMES.outings ? 5 : 6);
  for (const i of g.investments ?? []) {
    if (i.kind === "sponsor" && i.waves < 4 &&
      ((from === i.home && to === i.place) || (to === i.home && from === i.place))) sizes.push(6);
  }
  for (const id of [from, to]) {
    const p = g.places[id];
    if (!p.home && p.lit && p.inside.length >= 5 && p.changesAt - g.clock <= (g.quick ? 5 : 30)) {
      sizes.push(g.clock >= TIMES.big ? 8 : 5);
    }
  }
  sizes = sizes.sort((a, b) => b - a);
  if (!sizes.length) return 1;
  // Prefer a vehicle that fits most of the groups, using the fleet that exists.
  const fleet = fleetOf(g).filter((c) => !c.parked);
  const largestOwned = Math.max(0, ...fleet.map((c) => c.capacity));
  const useful = sizes.filter((s) => s <= largestOwned);
  if (!useful.length) return sizes[sizes.length - 1];
  // If only a minority needs eight seats, a six-seat van can still carry the rest.
  const top = useful[0];
  if (top > 6) {
    const huge = useful.filter((s) => s > 6).reduce((n, s) => n + s, 0);
    const all = useful.reduce((n, s) => n + s, 0);
    if (huge * 2 < all) return useful.find((s) => s <= 6) ?? top;
  }
  return top;
}

function protectedMove(g: Game, c: Car, from: number, to: number): boolean {
  if (g.bao === 1) return false;
  // Do not cancel a move the player has planned unless the destination is the same.
  if (!Fleet.festivalAssigned(g, c)) return false;
  if (from === 6 || to === 6) {
    const r = g.routes.find((x) => x.id === c.route)!;
    if (serves(r, from, to)) return false;
    // After the crowd changes, its vans may switch to the other festival route.
    if (g.clock >= TIMES.festival + 60 && g.clock < TIMES.festivalClose) {
      return !Fleet.festivalVenues(g).some((v) => (from === v && to === 6) || (to === v && from === 6));
    }
    return g.clock < TIMES.festivalClose;
  }
  const f = g.places[6];
  // Keep festival vans until the final closing is cleared.
  if (g.clock >= TIMES.festivalClose && f.queue.filter((q) => !q.bao).length === 0) return false;
  return true;
}

function improves(g: Game, cars: Car[], from: number, to: number): boolean {
  if (!cars.length) return false;
  const source = g.routes.find((r) => r.id === cars[0].route);
  if (!source) return true;
  return cars.reduce((n, c) => n + routeValue(g, c, from, to) - routeValue(g, c, source.from, source.to), 0) > 0;
}

let adviceSuppressMoves = false;
let adviceSuppressDispatch = false;
function movable(g: Game, c: Car, from: number, to: number): boolean {
  if (adviceSuppressMoves && c.route >= 0 && g.bao !== 1) return false;
  if (c.parked) return false;
  if (g.bao === 1) return true;
  if (protectedMove(g, c, from, to)) return false;
  if (c.route < 0) return true;
  if (c.prepared || c.follow) return false;
  if (!g.quick) {
    const changing = g.clock >= TIMES.festival &&
      ((g.clock < TIMES.festival + 5) || (g.clock >= TIMES.festival + 60 && g.clock < TIMES.festival + 75) ||
       (g.clock >= TIMES.festivalClose && g.clock < TIMES.festivalClose + 12));
    if (g.time - (c.assignedAt ?? -100) < (changing ? 25 : 35)) return false;
    if (g.time - (g.lastRouteOrder ?? -100) < (changing ? 8 : 12)) return false;
  }
  return true;
}

function refineAdvice(g: Game, input: { text: string; action: Action | null }): { text: string; action: Action | null } {
  let a = input.action;
  if (!a) return input;
  const fleet = fleetOf(g);

  if (a.type === "route" && g.quick && g.level === 5 && g.bao !== 1 && (a.from === 6 || a.to === 6)) {
    return input;
  }
  if (a.type === "route" && g.quick && g.level === 5 && g.bao !== 1) {
    const serving = fleet.filter((c) => !c.parked && Fleet.festivalAssigned(g, c)).length;
    if (serving >= Math.floor(fleet.length * .6)) return { text: "", action: null };
  }
  if (a.type === "route" && g.bao !== 1) {
    const need = routeNeed(g, a.from, a.to);
    let c = fleet.find((x) => x.id === (a as { car: number }).car);
    const from = a.from, to = a.to;
    const fits = (x: Car) => movable(g, x, from, to) && x.capacity >= need;
    if (!c || !fits(c)) {
      const alternatives = fleet.filter((x) => fits(x) && x.dispatch < 0 && x.route !== g.routes.find((r) => serves(r, from, to))?.id)
        .sort((x, y) => {
          const score = (c: Car) => {
            const r = g.routes.find((r) => r.id === c.route);
            const own = r ? routeValue(g, c, r.from, r.to) : -20;
            return own + (c.passengers.length ? 4 : 0) + Math.min(dist(c, g.places[from]), dist(c, g.places[to])) * .1 +
              (c.prepared ? 8 : 0);
          };
          return score(x) - score(y);
        });
      c = alternatives[0];
      if (!c) return { text: "", action: null };
    }
    let team = [c];
    if (fleet.length >= 3) {
      const source = c;
      const mates = fleet.filter((x) => x.id !== source.id && !x.parked && x.route === source.route &&
        x.dispatch < 0 && !x.prepared && fits(x));
      if (source.route < 0) {
        team.push(...fleet.filter((x) => x.id !== source.id && !x.parked && x.route < 0));
      } else if (!source.prepared) {
        // Move the suitable cars of this route together when its remaining work is smaller.
        const selected = [source, ...mates];
        const nearFestival = !g.quick && g.clock >= TIMES.festival - 30 && g.clock < TIMES.festival;
        if (mates.length && (improves(g, selected, from, to) || nearFestival)) team = selected;
        else {
          // Move half only when the source route still has work: take cars needing the same destination.
          const garage = source.garage;
          const garageMates = mates.filter((x) => x.garage === garage);
          if (garageMates.length && improves(g, [source, ...garageMates], from, to)) team = [source, ...garageMates];
        }
      }
    }
    if (team.length > 4) {
      // Prefer a complete garage within this route; otherwise send the four nearest cars.
      const garages = [...new Set(team.map((x) => x.garage))];
      const sameGarage = team.filter((x) => x.garage === team[0].garage);
      if (garages.length > 1 && sameGarage.length >= 2 && sameGarage.length <= 4) team = sameGarage;
      else team = [...team].sort((x, y) =>
        Math.min(dist(x, g.places[from]), dist(x, g.places[to])) -
        Math.min(dist(y, g.places[from]), dist(y, g.places[to]))).slice(0, 4);
    }
    if (team.length === 1 && fleet.length >= 4 && team[0].route >= 0) {
      // Find companions for a small team: same route first, then the same garage.
      const lead = team[0];
      const extras = fleet.filter((x) => x !== lead && x.route >= 0 && x.dispatch < 0 && fits(x) &&
        (x.route === lead.route || x.garage === lead.garage) && improves(g, [x], from, to));
      extras.sort((x, y) => Number(y.route === lead.route) - Number(x.route === lead.route));
      const companions = extras.filter((x) => x.route === (extras[0]?.route ?? -1)).slice(0, 2);
      team.push(...companions);
    }
    const ids = team.map((x) => x.id);
    // Never change an existing destination fare merely by moving cars onto it.
    const existing = g.routes.find((r) => serves(r, from, to));
    let fare = a.fare;
    if (existing) {
      if (fare !== undefined && fare !== existing.fare) {
        const desired = desiredFare(g, from, to);
        if (desired !== fare) fare = existing.fare;
      }
    }
    a = { type: "route", from, to, ...(fare !== undefined ? { fare } : {}), car: ids[0],
      ...(ids.length > 1 ? { cars: ids } : {}) };
    return makeAdvice(g, a);
  }

  if (a.type === "dispatch" && festivalActive(g)) {
    const place = a.place;
    const available = fleet.filter((c) => {
      if (c.parked || c.passengers.length) return false;
      if (!Fleet.festivalAssigned(g, c)) return true;
      const r = g.routes.find((r) => r.id === c.route)!;
      return r.from === place || r.to === place;
    });
    if (!available.length) return { text: "", action: null };
  }

  if ((a.type === "park" || a.type === "sell")) {
    const c = fleet.find((x) => x.id === (a as { car: number }).car);
    if (c && Fleet.festivalAssigned(g, c) && !c.parked && g.cash >= wageBill(g)) return { text: "", action: null };
    if (a.type === "park" && c && !g.quick && fleet.length >= 3) {
      const source = c;
      const mates = fleet.filter((x) => x.id !== source.id && x !== fleet[0] && x.route === source.route &&
        x.parked === source.parked && !Fleet.festivalAssigned(g, x) &&
        (source.parked ? g.time - (x.parkedAt ?? -100) >= 30 && x.fatigue < .3 :
          !x.passengers.length && (g.cash < wageBill(g) || x.fatigue >= .8)));
      // Keep one working car on the road.
      const working = fleet.filter((x) => !x.parked).length;
      const team = [source, ...(source.parked ? mates : mates.slice(0, Math.max(0, working - 2)))];
      if (team.length > 1) a = { type: "park", car: source.id, cars: team.map((x) => x.id) };
      return makeAdvice(g, a);
    }
  }
  if (a.type === "buy" && a.kind !== "garage") {
    const action = a;
    const large = Fleet.uncovered(g).filter((u) => u.groups > 0);
    // When buying for an uncovered group, buy a vehicle that can actually carry it.
    const target = large.find((u) => u.place.id === action.place);
    if (target && VEHICLES[action.kind].seats < target.largest &&
        fleet.every((c) => c.parked || c.capacity < target.largest)) {
      return { text: "", action: null };
    }
  }
  return { text: input.text, action: a };
}

function surplusInvestment(g: Game): Action | null {
  const fleet = fleetOf(g);
  const reserve = wageBill(g) * 2 + 80;
  const investments = g.investments ?? [];
  const vans = fleet.filter((c) => !c.parked && c.capacity >= 6);
  const rich = { ...g, cash: 100000 };
  if (g.clock >= TIMES.big && vans.length >= 5 &&
      g.cash >= Fleet.investmentPrice(g, "host") + reserve &&
      !Fleet.investmentError(rich, "host", Fleet.festivalHome(g))) {
    return { type: "invest", kind: "host", place: Fleet.festivalHome(g) };
  }
  if (g.clock >= 420 && g.clock < TIMES.festivalClose - 100 &&
      g.cash >= Fleet.investmentPrice(g, "workshop") + reserve + 150) {
    const garages = g.places.filter((p) => !Fleet.investmentError(rich, "workshop", p.id) &&
      fleet.filter((c) => c.garage === p.id && !c.parked).length >= 3);
    garages.sort((a, b) => fleet.filter((c) => c.garage === b.id).length - fleet.filter((c) => c.garage === a.id).length);
    if (garages.length) return { type: "invest", kind: "workshop", place: garages[0].id };
  }
  if (vans.length >= 3 && g.cash >= Fleet.investmentPrice(g, "sponsor") + reserve + 150 &&
      !investments.some((i) => i.kind === "sponsor" && i.waves < 4)) {
    const venues = g.places.filter((p) => !Fleet.investmentError(rich, "sponsor", p.id));
    venues.sort((a, b) => people(a.queue) - people(b.queue));
    for (const p of venues) {
      const home = Fleet.sponsorHome(g, p.id);
      if (vans.some((c) => { const r = effectiveRoute(g, c); return !!r && serves(r, home, p.id); }))
        return { type: "invest", kind: "sponsor", place: p.id };
    }
  }
  // Upgrade a garage's remaining small vehicles when there is still plenty of cash.
  if (g.clock >= TIMES.big && g.cash >= 1600) {
    for (const p of g.places.filter((p) => p.garage)) {
      const cars = fleet.filter((c) => c.garage === p.id && !c.parked && c !== fleet[0] && c.kind !== "bigvan");
      if (!cars.length) continue;
      const plan = Fleet.upgradePlan(g, cars);
      if (g.cash >= plan.cost + reserve + 300)
        return { type: "upgrade", car: cars[0].id, cars: cars.map((c) => c.id) };
    }
  }
  return null;
}

function vansCount(g: Game) { return fleetOf(g).filter((c) => c.capacity >= 6).length; }
function activeCount(g: Game) { return fleetOf(g).filter((c) => !c.parked).length; }
function festivalActive(g: Game) { return Fleet.festivalNight(g); }

export function driverName(c: Car): string {
  const kind = c.kind === "van" ? "van" : c.kind === "bigvan" ? "big van" : "taxi";
  return c.driver + "'s " + kind;
}

export function makeAdvice(g: Game, a: Action): { text: string; action: Action } {
  const name = (i: number) => g.places[i]?.name ?? "?";
  const car = (id: number) => {
    const c = g.cars.find((c) => c.id === id);
    return c ? driverName(c) : "Whole fleet";
  };
  let text = "";
  switch (a.type) {
    case "route": {
      if (a.cars && a.cars.length > 1) {
        const team = fleetOf(g).filter((c) => a.cars!.includes(c.id));
        const vans = team.filter((c) => c.kind === "van" || c.kind === "bigvan").length;
        const first = team[0];
        const r = first ? g.routes.find((r) => r.id === first.route) : undefined;
        const same = !!r && team.every((c) => c.route === r.id);
        const label = team.length + " cars" + (same ? " from " + name(r!.from) + "–" + name(r!.to) : "");
        text = "Move " + label + (vans ? " (" + vans + " van" + (vans === 1 ? "" : "s") + ")" : "") +
          " to " + name(a.from) + "–" + name(a.to) + (a.fare ? " at $" + a.fare : "") + ".";
      } else text = "Send " + car(a.car) + " between " + name(a.from) + " and " + name(a.to) + (a.fare ? " at $" + a.fare : "") + ".";
      break;
    }
    case "prepare": {
      const n = a.cars?.length ?? 1;
      const c = g.cars.find((c) => c.id === a.car);
      const r = c && g.routes.find((r) => r.id === c.route);
      text = "Plan for " + (r ? name(r.from) + "–" + name(r.to) + " (" + n + " cars)" : n + " cars") +
        " to move to " + name(a.from) + "–" + name(a.to) +
        (a.when === "festival" ? " when the festival starts." : " after closing.");
      break;
    }
    case "upgrade": {
      const team = selectedCars(g, a);
      const plan = Fleet.upgradePlan(g, team);
      text = "Upgrade " + plan.items.length + " car" + (plan.items.length === 1 ? "" : "s") +
        (team[0] ? " on " + (() => { const r = g.routes.find((r) => r.id === team[0].route); return r ? name(r.from) + "–" + name(r.to) : driverName(team[0]); })() : "") +
        " to " + (g.clock >= TIMES.big ? "8-seat big vans" : "6-seat vans") + " for $" + plan.cost + ".";
      break;
    }
    case "invest": {
      const price = Fleet.investmentPrice(g, a.kind);
      if (a.kind === "sponsor") text = "Sponsor " + name(a.place) + " for $" + price + ": groups will come from " +
        name(Fleet.sponsorHome(g, a.place)) + ". Keep vans ready for when it closes.";
      else if (a.kind === "workshop") text = "Build a workshop at " + name(a.place) + " garage for $" + price +
        ": its cars drive 35% faster; maintenance $10 per bill.";
      else text = "Host the festival for $" + price + ": extra festival groups will prefer your cars.";
      break;
    }
    case "follow": text = a.allow ? "Set these cars to follow crowds." : "Keep these cars on their routes."; break;
    case "lend": text = a.allow ? "Allow these cars to be lent." : "Keep these cars on their routes."; break;
    case "fare": {
      const r = g.routes.find((r) => r.id === a.route);
      text = r ? "Set " + name(r.from) + "–" + name(r.to) + " fare to $" + a.fare + "." : "Set fare to $" + a.fare + ".";
      break;
    }
    case "buy": text = "Buy a " + VEHICLES[a.kind].name.toLowerCase() + " at " + name(a.place) + " for $" + VEHICLES[a.kind].price + "."; break;
    case "park": {
      const c = g.cars.find((c) => c.id === a.car);
      text = (c?.parked ? "Resume " : "Park ") +
        (a.cars && a.cars.length > 1 ? a.cars.length + " cars, including " + car(a.car) : car(a.car)) + ".";
      break;
    }
    case "dispatch": text = "Send free cars to " + name(a.place) + (Fleet.festivalNight(g) ? "; keep other festival cars where they are." : "."); break;
    case "link": text = "Link garages: press Q, click " + name(a.from) + " Garage, then " + name(a.to) + " Garage."; break;
    case "keep": text = "Change whether this route lends its cars."; break;
    case "sell": text = "Sell " + car(a.car) + "."; break;
  }
  return { text, action: a };
}

export function groupWarning(g: Game): { place: number; count: number; remaining: number; dest: number; text: string } | null {
  if (g.over) return null;
  let best: { place: number; count: number; remaining: number; dest: number; text: string } | null = null;
  let bestPriority = Infinity;
  for (const p of g.places) {
    if (!p.open) continue;
    const groups = p.queue.filter((q) => {
      if (q.bao || q.size <= 2) return false;
      const left = patience(g) - (g.time - q.since);
      const covered = Fleet.serviceCars(g, p.id, q).length > 0;
      const warning = g.quick ? (covered ? 6 : 12) : (covered ? 30 : 75);
      return left <= warning;
    });
    if (!groups.length) continue;
    groups.sort((a, b) => a.since - b.since);
    // Prefer an uncovered group at this place when it is similarly urgent.
    const uncovered = groups.filter((q) => !Fleet.serviceCars(g, p.id, q).length);
    const first = uncovered.length && uncovered[0].since - groups[0].since <= 20 ? uncovered[0] : groups[0];
    const remaining = Math.max(0, Math.ceil(patience(g) - (g.time - first.since) - 1e-8));
    const count = people(groups);
    const missing = !Fleet.serviceCars(g, p.id, first).length;
    const priority = remaining - (missing ? (g.quick ? 3 : 20) : 0);
    if (!best || priority < bestPriority) {
      bestPriority = priority;
      const vehicle = VEHICLES[Fleet.neededVehicle(first.size)].name.toLowerCase();
      best = {
        place: p.id, count, remaining, dest: first.dest,
        text: "Warning: " + count + " riders in groups at " + p.name + ". " +
          (missing ? "No suitable car serves a group of " + first.size + " going to " + g.places[first.dest].name + "." :
            "A group of " + first.size + " going to " + g.places[first.dest].name + " is still waiting.") +
          " They leave in " + remaining + "s; use a " + vehicle + " or larger.",
      };
    }
  }
  return best;
}

export function closingWarning(g: Game): string {
  if (g.over) return "";
  const venues = g.places.filter((p) => p.open && !p.home && p.lit && p.inside.length >= (g.quick ? 5 : 8) &&
    p.changesAt - g.clock <= (g.quick ? 4 : 30)).sort((a, b) => a.changesAt - b.changesAt);
  for (const p of venues) {
    const vans = fleetOf(g).filter((c) => {
      if (c.parked || c.capacity < 6) return false;
      const r = effectiveRoute(g, c);
      return !!r && (r.from === p.id || r.to === p.id);
    });
    if (!vans.length) return p.name + " closes in " + Math.ceil(p.changesAt - g.clock) + "s with " +
      p.inside.length + " visitors inside, and no van is assigned there.";
  }
  return "";
}

export function festivalWarning(g: Game): string {
  if (g.over || g.quick) return "";
  if (g.clock >= TIMES.festival - 120 && g.clock < TIMES.festival) {
    return "Festival in " + clockLabel(Math.ceil(TIMES.festival - g.clock)) +
      ": festival score starts at 0–0. Send vans from " + g.places[Fleet.festivalHome(g)].name +
      " to Festival Square.";
  }
  if (g.clock >= TIMES.festival + 30 && g.clock < TIMES.festival + 60) {
    return "Festival crowds move in " + Math.ceil(TIMES.festival + 60 - g.clock) + "s to " +
      Fleet.festivalVenues(g).map((i) => g.places[i].name).join(" and ") + ". Bring those groups to Festival Square.";
  }
  if (g.clock >= TIMES.festivalClose - 30 && g.clock < TIMES.festivalClose) {
    return "Festival Square closes in " + Math.ceil(TIMES.festivalClose - g.clock) +
      "s. Most groups will need Station; move festival vans to Festival Square–Station.";
  }
  return "";
}

export function investmentText(g: Game): string[] {
  const out: string[] = [];
  for (const i of g.investments ?? []) {
    if (i.kind === "sponsor" && i.waves < 4) {
      const left = Math.max(0, Math.ceil(i.start + 10 + i.waves * 20 - g.clock));
      out.push("Sponsored " + g.places[i.place].name + ": groups from " + g.places[i.home].name +
        " in " + left + "s (" + (4 - i.waves) + " waves left)");
    }
  }
  return out;
}

function adviceStillValid(g: Game, saved: { text: string; action: Action | null }): boolean {
  const a = saved.action;
  if (!a) return true;
  const fleet = fleetOf(g);
  const car = "car" in a && a.car !== undefined ? fleet.find((c) => c.id === a.car) : undefined;
  switch (a.type) {
    case "route": {
      if (!car || a.from === a.to || !g.places[a.from].open || !g.places[a.to].open) return false;
      if (g.bao === 1) return serves({ id: 0, from: a.from, to: a.to, fare: 4, keep: false }, 1, 0);
      if (car.parked || car.dispatch >= 0) return false;
      const current = g.routes.find((r) => r.id === car.route);
      if (current && serves(current, a.from, a.to) && (a.fare === undefined || current.fare === a.fare)) return false;
      const team = a.cars ?? [a.car];
      for (const id of team) {
        const c = fleet.find((x) => x.id === id);
        if (!c || c.parked || protectedMove(g, c, a.from, a.to)) return false;
      }
      // If this was the advised vehicle, discard it when it cannot carry the waiting groups.
      const need = routeNeed(g, a.from, a.to);
      if (car.capacity < need && fleet.some((c) => !c.parked && c.capacity >= need && !protectedMove(g, c, a.from, a.to))) return false;
      return true;
    }
    case "prepare":
      return a.when !== "festival" || (g.clock < TIMES.festival &&
        (a.cars ?? [a.car]).every((id) => fleet.some((c) => c.id === id && !c.prepared)));
    case "upgrade": {
      const plan = Fleet.upgradePlan(g, a.cars ? fleet.filter((c) => a.cars!.includes(c.id)) : fleet.filter((c) => c.id === a.car));
      return plan.items.length > 0 && plan.items.length === (a.cars?.length ?? 1) && g.cash >= plan.cost;
    }
    case "invest":
      return !Fleet.investmentError(g, a.kind, a.place);
    case "lend":
    case "follow":
      return true;
    case "fare": {
      const r = g.routes.find((r) => r.id === a.route);
      return !!r && r.fare !== a.fare && fleet.some((c) => !c.parked && effectiveRoute(g, c)?.id === r.id);
    }
    case "buy": {
      if (!g.places[a.place].open || g.cash < VEHICLES[a.kind].price ||
          g.clock < (a.kind === "garage" ? Fleet.garageOpens(g) : VEHICLES[a.kind].opens)) return false;
      if (a.kind === "garage") return !g.places[a.place].garage && g.places.filter((p) => p.garage).length < RULES.maxGarages;
      if (fleet.length >= garageCapacity(g)) return false;
      const large = oversizedGroups(g);
      return !large.some((x) => VEHICLES[a.kind].seats < x.q.size);
    }
    case "park":
      return !!car && makeAdvice(g, a).text === saved.text && (!car.parked ||
        g.time - (car.parkedAt ?? -100) >= (g.quick ? 6 : 30));
    case "dispatch":
      return g.time >= g.dispatchReady && fleet.some((c) => !c.parked && !c.passengers.length);
    case "link":
      return g.clock >= TIMES.share && g.places[a.from].garage && g.places[a.to].garage &&
        !g.links.some(([x, y]) => (x === a.from && y === a.to) || (x === a.to && y === a.from));
    case "sell":
      return !!car && !car.passengers.length;
    case "keep":
      return true;
  }
}

export function advice(g: Game): { text: string; action: AdviceAction | null } {
  if (g.over) return { text: "", action: null };
  const saved = g.shownAdvice;
  const age = saved ? g.time - saved.since : Infinity;
  const first = g.bao === 1 || (!g.routes.length && g.mode !== "fleet");
  if (first) {
    if (g.bao !== 1 && saved && age >= 0 && age < (g.quick ? 2 : 8) && adviceStillValid(g, saved))
      return { text: saved.text, action: saved.action };
    const fresh = chooseAdvice(g);
    if (!saved || saved.text !== fresh.text) g.shownAdvice = { ...fresh, since: g.time };
    return fresh;
  }
  const hold = saved?.action ? (g.quick ? 2 : 8) : (g.quick ? .5 : 1);
  if (saved && age >= 0 && age < hold && adviceStillValid(g, saved)) {
    // A missed wage bill or an urgent group can interrupt an ordinary suggestion.
    const emergency = g.cash < 0 && saved.action?.type !== "park";
    const urgent = groupWarning(g);
    const urgentBreak = !!urgent && urgent.remaining <= (g.quick ? 2 : 6) && (saved.action?.type === "buy" || saved.action?.type === "invest");
    if (!emergency || age < 1) {
      if (!urgentBreak) return { text: saved.text, action: saved.action };
    }
  }
  // Avoid recomputing an empty or identical suggestion many times within one frame.
  const initial = chooseAdvice(g);
  let fresh = refineAdvice(g, initial);
  if (fresh.action && !adviceStillValid(g, fresh)) fresh = { text: "", action: null };
  if (initial.action && !fresh.action) {
    try {
      adviceSuppressMoves = true;
      adviceSuppressDispatch = initial.action.type === "dispatch";
      fresh = refineAdvice(g, chooseAdvice(g));
      if (fresh.action && !adviceStillValid(g, fresh)) fresh = { text: "", action: null };
      if (!fresh.action && !adviceSuppressDispatch) {
        adviceSuppressDispatch = true;
        fresh = refineAdvice(g, chooseAdvice(g));
        if (fresh.action && !adviceStillValid(g, fresh)) fresh = { text: "", action: null };
      }
    } finally {
      adviceSuppressMoves = false;
      adviceSuppressDispatch = false;
    }
  }
  g.shownAdvice = { ...fresh, since: g.time };
  return { text: fresh.text, action: fresh.action };
}

export function publicState(g: Game) {
  const [wen, rival] = scores(g);
  const ad = advice(g);
  const bill = wageBill(g);
  return {
    time: g.time, clock: Math.round(g.clock * 100) / 100, seed: g.seed, level: g.level,
    version: "phase2", mode: g.mode, rules: g.routeRule + "/" + g.fleetRule,
    cash: g.cash, carried: g.carried, rivalCarried: g.rivalCarried, groupsCarried: g.groupsCarried,
    festival: g.festival, rivalFestival: g.rivalFestival, goal: goal(g),
    remaining: Math.max(0, Math.round((g.endAt - g.time) * 10) / 10),
    income: g.income, wages: g.wages, bill,
    billIn: Math.round((wageInterval(g) - g.wageClock) * 10) / 10,
    garageSpaces: Math.max(0, garageCapacity(g) - fleetOf(g).length),
    bottleneck: bottleneck(g),
    crowd: g.largeGroups ? "large groups" : "small parties",
    progress: Math.round(Math.max(0, Math.min(1, g.quick ? wen / Math.max(1, goal(g)) : g.clock / TIMES.end)) * 100) / 100,
    danger: Math.round(Math.max(0, Math.min(1, Math.max(g.cash < 0 ? 1 : (bill * 2 - g.cash) / Math.max(1, bill * 2), (rival - wen + 5) / Math.max(10, rival + wen)))) * 100) / 100,
    score: wen - rival + Math.round(g.cash / 20),
    places: g.places.map((p) => ({
      id: p.id, name: p.name, x: p.x, z: p.z, home: p.home, open: p.open, lit: p.lit,
      changesIn: p.open && !p.home && Number.isFinite(p.changesAt) ? Math.max(0, Math.round((p.changesAt - g.clock) * 10) / 10) : 0,
      inside: p.inside.length, garage: p.garage, incoming: incoming(g, p.id),
      sorelFare: p.sorelFare, sorelNextFare: p.priceChangesAt === Infinity ? p.sorelFare : p.sorelNextFare,
      singles: people(p.queue.filter((q) => q.size <= 2)),
      groups: people(p.queue.filter((q) => q.size > 2)),
      parties: p.queue.map((q) => ({ size: q.size, dest: q.dest, waited: Math.floor(g.time - q.since) })),
    })),
    routes: g.routes.map((r) => ({ id: r.id, start: r.from, end: r.to, fare: r.fare, keep: r.keep, fareAge: Math.round((g.time - (r.fareSince ?? -10)) * 10) / 10 })),
    cars: fleetOf(g).map((c) => ({
      id: c.id, kind: c.kind, driver: c.driver, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100,
      at: c.at, target: c.target, capacity: c.capacity, route: c.route, loan: c.loan,
      parked: c.parked, riders: load(c), fatigue: Math.round(c.fatigue * 100) / 100,
      familiar: [...c.homeFamiliar], garage: c.garage, dispatch: c.dispatch,
        lend: !!c.lend, follow: !!c.follow, prepared: c.prepared ?? null,
        assigned: Math.round((g.time - (c.assignedAt ?? -100)) * 10) / 10,
    })),
    sorel: g.cars.filter((c) => c.owner === "sorel").map((c) => ({
      id: c.id, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100,
      at: c.at, target: c.target, capacity: c.capacity, riders: load(c),
    })),
    sorelTarget: g.sorelTarget,
    sorelFollowIn: g.followAt >= 0 ? Math.max(0, Math.round((g.followAt - g.time) * 10) / 10) : -1,
    links: g.links.map(([a, b]) => ({ a, b })),
    dispatchIn: Math.max(0, Math.round((g.dispatchReady - g.time) * 10) / 10),
      investments: {
        sponsor: Fleet.investmentPrice(g, "sponsor"), workshop: Fleet.investmentPrice(g, "workshop"),
        host: Fleet.investmentPrice(g, "host"),
        available: g.places.flatMap((p) => (["sponsor", "workshop", "host"] as const)
          .filter((kind) => (kind !== "host" || p.id === Fleet.festivalHome(g)) && !Fleet.investmentError(g, kind, p.id))
          .map((kind) => ({ kind, place: p.id, home: kind === "host" ? Fleet.festivalHome(g) : Fleet.sponsorHome(g, p.id) }))),
        bought: (g.investments ?? []).map((i) => ({ kind: i.kind, place: i.place, home: i.home, active: i.kind === "sponsor" && i.waves < 4 })),
      },
      festivalPlan: { home: Fleet.festivalHome(g), gathering: Fleet.festivalGathering(g), regulars: Fleet.returningRegulars(g) },
      adviceCars: !ad.action ? [] : "cars" in ad.action && ad.action.cars ? [...ad.action.cars] :
        "car" in ad.action && ad.action.car ? [ad.action.car] : [],
    bao: g.bao, bestMoments: g.bestMoments,
    outing: g.outing ?? null, sweep: g.sweep ?? null,
    events: [...eventText(g), ...investmentText(g)], warning: [festivalWarning(g), groupWarning(g)?.text ?? "", closingWarning(g)].filter(Boolean).join(" · "),
    player: { x: g.cars[0]?.x ?? 0, z: g.cars[0]?.z ?? 0 },
    advice: ad.text, message: g.message, over: g.over, won: g.won, killedBy: g.killedBy,
  };
}
