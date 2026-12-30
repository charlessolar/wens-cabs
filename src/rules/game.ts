export const STEP = 1 / 20;
export const NIGHT = 30;
export const GOAL = 30;
export const COSTS = { taxi: 55, van: 85, garage: 130 };
export const FARES = [2, 4, 6];
export const SOREL_FARE = 2;
export type Party = { id: number; size: number; dest: number; since: number; reason: string };
export type Place = {
  id: number; name: string; x: number; z: number; lit: boolean; changesAt: number;
  inside: number; queue: Party[]; garage: boolean; attraction: number;
};
export type Route = { id: number; from: number; to: number; fare: number };
export type Car = {
  id: number; owner: "wen" | "sorel"; kind: "taxi" | "van"; x: number; z: number;
  at: number; target: number; capacity: number; route: number; parked: boolean;
  passengers: Party[]; deliver: number; wait: number; dispatch: number;
};
export type Game = {
  seed: number; rng: number; steps: number; time: number; cash: number;
  places: Place[]; routes: Route[]; cars: Car[];
  carried: number; rivalCarried: number; groupsCarried: number; income: number; wages: number;
  nextId: number; selected: number; over: boolean; won: boolean; killedBy: string | null;
  message: string; sorelTarget: number; lastHonk: number;
};
export type Action =
  | { type: "route"; from: number; to: number; fare: number; car: number }
  | { type: "fare"; route: number; fare: number }
  | { type: "buy"; kind: string; place: number }
  | { type: "park"; car: number }
  | { type: "dispatch"; place: number };

function random(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const load = (c: Car) => c.passengers.reduce((n, p) => n + p.size, 0);
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function startGame(seed = 1): Game {
  const places: Place[] = [
    { id: 0, name: "Apartments", x: -6, z: 4 },
    { id: 1, name: "Night Market", x: -4, z: -4 },
    { id: 2, name: "Club", x: 5, z: -3.5 },
    { id: 3, name: "Noodle Bar", x: 6, z: 4 },
  ].map((p) => ({ ...p, lit: true, changesAt: 0, inside: 0, queue: [], garage: p.id === 0, attraction: 1 }));
  const g: Game = {
    seed: seed >>> 0, rng: seed >>> 0, steps: 0, time: 0, cash: 150,
    places, routes: [], cars: [], carried: 0, rivalCarried: 0, groupsCarried: 0,
    income: 0, wages: 0, nextId: 1, selected: 1, over: false, won: false,
    killedBy: null, message: "Draw a route from Apartments to a lit venue.", sorelTarget: 0, lastHonk: -10,
  };
  for (const p of places.slice(1)) {
    p.changesAt = Math.round((7 + random(g) * 6) * 20) / 20;
    p.attraction = 0.5 + random(g);
    p.inside = 2 + Math.floor(random(g) * 3);
  }
  addCar(g, "wen", "taxi", 0);
  addCar(g, "sorel", "taxi", 0);
  addCar(g, "sorel", "taxi", 1 + Math.floor(random(g) * 3));
  for (let i = 0; i < 5; i++) spawn(g);
  return g;
}

function addCar(g: Game, owner: Car["owner"], kind: Car["kind"], at: number): Car {
  const p = g.places[at];
  const c: Car = {
    id: g.nextId++, owner, kind, x: p.x, z: p.z, at, target: -1,
    capacity: owner === "sorel" ? 2 : kind === "van" ? 6 : 4,
    route: -1, parked: false, passengers: [], deliver: -1, wait: 0, dispatch: -1,
  };
  g.cars.push(c);
  return c;
}

function venue(g: Game): number {
  const open = g.places.filter((p) => p.id !== 0 && p.lit);
  if (!open.length) return 1 + Math.floor(random(g) * 3);
  let n = random(g) * open.reduce((s, p) => s + p.attraction, 0);
  for (const p of open) { n -= p.attraction; if (n <= 0) return p.id; }
  return open[open.length - 1].id;
}
function spawn(g: Game) {
  const p = g.places[0];
  if (p.queue.length < 24) p.queue.push({ id: g.nextId++, size: 1, dest: venue(g), since: g.time, reason: "Going to a lit venue" });
}

export function applyAction(g: Game, a: Action): boolean {
  if (g.over) return false;
  const validPlace = (n: number) => Number.isInteger(n) && n >= 0 && n < g.places.length;
  switch (a.type) {
    case "route": {
      if (!validPlace(a.from) || !validPlace(a.to) || a.from === a.to || !FARES.includes(a.fare)) return refuse(g, "Choose two different places and a fare of $2, $4 or $6.");
      const fleet = g.cars.filter((c) => c.owner === "wen");
      if (a.car !== 0 && !fleet.some((c) => c.id === a.car)) return refuse(g, "Choose one of your cars.");
      let r = g.routes.find((r) => (r.from === a.from && r.to === a.to) || (r.from === a.to && r.to === a.from));
      if (!r) { r = { id: g.nextId++, from: a.from, to: a.to, fare: a.fare }; g.routes.push(r); }
      r.fare = a.fare;
      for (const c of fleet) if (a.car === 0 || c.id === a.car) {
        c.route = r.id;
        if (!c.passengers.length && !c.parked && c.target !== -1 && c.target !== r.from && c.target !== r.to) {
          // Finish toward the nearest endpoint; riders already aboard are always delivered.
          c.target = nearestEnd(c, r, g);
        }
      }
      g.message = "Route drawn: " + g.places[r.from].name + " to " + g.places[r.to].name + ", $" + r.fare + " per rider.";
      return true;
    }
    case "fare": {
      const targets = g.routes.filter((r) => a.route === 0 || r.id === a.route);
      if (!targets.length || !FARES.includes(a.fare)) return refuse(g, "Draw a route before setting its fare.");
      for (const r of targets) r.fare = a.fare;
      g.message = "Fare set to $" + a.fare + " per rider. Sorel charges $2.";
      return true;
    }
    case "buy": {
      if (a.kind !== "taxi" && a.kind !== "van" && a.kind !== "garage") return refuse(g, "Choose a taxi, van or garage.");
      if (!validPlace(a.place)) return refuse(g, "Choose a place.");
      if (a.kind === "garage" && g.places[a.place].garage) return refuse(g, "This place already has a garage.");
      const cost = COSTS[a.kind];
      if (g.cash < cost) return refuse(g, "Not enough cash.");
      const capacity = 3 + (g.places.filter((p) => p.garage).length - 1) * 3;
      if (a.kind !== "garage" && g.cars.filter((c) => c.owner === "wen").length >= capacity) return refuse(g, "Build a garage to house more cars.");
      g.cash -= cost;
      if (a.kind === "garage") g.places[a.place].garage = true;
      else {
        const garages = g.places.filter((p) => p.garage);
        const base = garages.sort((p, q) => distance(p, g.places[a.place]) - distance(q, g.places[a.place]))[0];
        const c = addCar(g, "wen", a.kind, base.id);
        const matching = [...g.routes].reverse().find((r) => r.from === a.place || r.to === a.place);
        c.route = (matching ?? g.routes[g.routes.length - 1])?.id ?? -1;
      }
      g.message = "Bought " + a.kind + " for $" + cost + ".";
      return true;
    }
    case "park": {
      const fleet = g.cars.filter((c) => c.owner === "wen" && (a.car === 0 || c.id === a.car));
      if (!fleet.length) return refuse(g, "Choose one of your cars.");
      const park = fleet.some((c) => !c.parked);
      for (const c of fleet) c.parked = park;
      g.message = park ? "Parking after delivering riders aboard. Parked drivers charge less." : "Cars are back on their routes.";
      return true;
    }
    case "dispatch": {
      if (!validPlace(a.place)) return refuse(g, "Choose a place.");
      let sent = 0;
      for (const c of g.cars) if (c.owner === "wen" && !c.parked && !c.passengers.length) {
        c.dispatch = a.place;
        c.target = a.place;
        c.at = -1;
        c.wait = 0;
        sent++;
      }
      if (!sent) return refuse(g, "No free cars to send.");
      g.message = "Sent " + sent + " free car" + (sent === 1 ? "" : "s") + " to " + g.places[a.place].name + ".";
      return true;
    }
  }
}
function refuse(g: Game, message: string) { g.message = message; return false; }
function nearestEnd(c: Car, r: Route, g: Game) {
  return distance(c, g.places[r.from]) <= distance(c, g.places[r.to]) ? r.from : r.to;
}

function releaseGroups(g: Game, p: Place) {
  while (p.inside > 0) {
    let size = Math.min(p.inside, 3 + Math.floor(random(g) * 3));
    const left = p.inside - size;
    if (left > 0 && left < 3) size = p.inside <= 6 ? p.inside : size - (3 - left);
    p.inside -= size;
    p.queue.push({ id: g.nextId++, size, dest: 0, since: g.time, reason: size > 2 ? "Staying together; Sorel has only 2 seats" : "Going home" });
  }
}

function sorelNear(g: Game, p: Place) {
  return g.cars.some((c) => c.owner === "sorel" && distance(c, p) < 3.5 && (c.at === p.id || c.target === p.id));
}

function arrive(g: Game, c: Car, index: number) {
  const p = g.places[index];
  c.x = p.x; c.z = p.z; c.at = index; c.target = -1; c.dispatch = -1;
  let paid = 0;
  const r = g.routes.find((r) => r.id === c.route);
  for (const party of c.passengers) {
    if (c.owner === "wen") {
      paid += party.size * (r?.fare ?? 4);
      g.carried += party.size;
      if (party.size > 2) {
        g.groupsCarried += party.size;
        g.lastHonk = g.time;
      }
    } else g.rivalCarried += party.size;
    if (index !== 0) {
      p.inside += party.size;
      if (!p.lit) releaseGroups(g, p);
    }
  }
  c.passengers = [];
  c.deliver = -1;
  g.cash += paid;
  g.income += paid;
  if (!c.parked) pickup(g, c, p);
  c.wait = c.owner === "sorel" ? 1.0 : 0.3;
}

function pickup(g: Game, c: Car, p: Place) {
  const r = g.routes.find((r) => r.id === c.route);
  const remaining: Party[] = [];
  let free = c.capacity - load(c);
  for (const party of p.queue) {
    let can = false;
    if (c.owner === "sorel") can = party.size <= 2;
    else if (r) {
      const serves = (p.id === r.from && party.dest === r.to) || (p.id === r.to && party.dest === r.from);
      can = serves;
      if (can && party.size <= 2 && r.fare > SOREL_FARE && sorelNear(g, p)) {
        can = false;
        party.reason = "Waiting for cheaper Sorel ($2)";
      }
    }
    if (can && (c.deliver === -1 || c.deliver === party.dest) && party.size <= free) {
      c.passengers.push(party);
      c.deliver = party.dest;
      free -= party.size;
    } else remaining.push(party);
  }
  p.queue = remaining;
}

function depart(g: Game, c: Car) {
  if (c.parked && !c.passengers.length) return;
  if (c.passengers.length) { c.target = c.deliver; c.at = -1; return; }
  const p = g.places[c.at];
  if (p) pickup(g, c, p);
  if (c.passengers.length) { c.target = c.deliver; c.at = -1; return; }

  if (c.owner === "sorel") {
    const options = g.places.filter((q) => q.id !== c.at);
    options.sort((a, b) => {
      const score = (q: Place) => q.queue.filter((v) => v.size <= 2).length + (q.id === 0 ? 2 : 0) + (q.id === g.sorelTarget ? 1 : 0);
      return score(b) - score(a);
    });
    // Keep some Sorel cars at the apartments, where most visitors begin.
    c.target = c.at === 0 ? options[0].id : 0;
    c.at = -1;
    return;
  }
  const r = g.routes.find((r) => r.id === c.route);
  if (!r) return;
  if (c.at !== r.from && c.at !== r.to) {
    const ends = [g.places[r.from], g.places[r.to]];
    ends.sort((a, b) => waitScore(b) - waitScore(a));
    c.target = ends[0].id;
  } else {
    const here = g.places[c.at];
    const other = g.places[c.at === r.from ? r.to : r.from];
    // Wait briefly at a closing venue that still has groups.
    if (!here.lit && here.id !== 0 && g.time < here.changesAt - 3 && here.queue.length) return;
    if (here.queue.some((v) => v.size > c.capacity && (v.dest === other.id)) && !other.queue.length) return;
    c.target = other.id;
  }
  c.at = -1;
}
function waitScore(p: Place) { return p.queue.reduce((n, v) => n + v.size, 0); }

export function stepGame(g: Game) {
  if (g.over) return;
  g.steps++;
  g.time = g.steps * STEP;
  if (g.steps % 10 === 0) spawn(g);
  if (g.steps % 30 === 0) spawn(g);

  for (const p of g.places.slice(1)) {
    if (g.time >= p.changesAt) {
      p.lit = !p.lit;
      if (!p.lit) {
        releaseGroups(g, p);
        p.changesAt = g.time + 6 + Math.round(random(g) * 40) / 20;
        g.message = p.name + " signs are dark. Friends are heading home together.";
      } else p.changesAt = g.time + 6 + Math.round(random(g) * 60) / 20;
    }
  }

  if (g.steps % 100 === 0) {
    const busy = [...g.places].sort((a, b) => waitScore(b) - waitScore(a))[0];
    g.sorelTarget = busy.id;
  }
  if (g.steps === 200) {
    addCar(g, "sorel", "taxi", 0);
    g.message = "Another Sorel two-seater has entered the city.";
  }

  for (const c of g.cars) {
    if (c.target !== -1) {
      const to = g.places[c.target];
      const d = distance(c, to);
      const move = (c.owner === "sorel" ? 5.5 : 9) * STEP;
      if (d <= move) arrive(g, c, c.target);
      else { c.x += (to.x - c.x) / d * move; c.z += (to.z - c.z) / d * move; }
    } else {
      c.wait -= STEP;
      if (c.wait <= 0) depart(g, c);
    }
  }

  if (g.steps % 100 === 0 && !g.over) {
    let bill = 0;
    for (const c of g.cars) if (c.owner === "wen") bill += c.parked ? 1 : c.kind === "van" ? 4 : 3;
    bill += (g.places.filter((p) => p.garage).length - 1) * 3;
    g.cash -= bill;
    g.wages += bill;
  }

  if (g.cash < 0) {
    g.over = true;
    g.killedBy = "Could not pay drivers: too many cars or too few rides. Park idle cars and collect groups.";
  } else if (g.carried >= GOAL && g.groupsCarried >= 8 && g.carried > g.rivalCarried) {
    g.over = true; g.won = true;
    g.message = "Wen's Cabs carried the most riders!";
  } else if (g.time >= NIGHT) {
    if (g.carried >= GOAL && g.carried > g.rivalCarried && g.groupsCarried >= 8) {
      g.over = true; g.won = true;
    } else {
      g.over = true;
      g.killedBy = !g.routes.length
        ? "Night ended without a route. Draw one with Q to start carrying riders."
        : g.groupsCarried < 8
          ? "Night ended with too few groups delivered. Send vans to venues when their signs go dark."
          : "Night ended before Wen's Cabs beat Sorel. Draw routes to busy venues and buy vans.";
    }
  }
}

export function publicState(g: Game) {
  return {
    time: g.time, seed: g.seed, cash: g.cash, carried: g.carried, rivalCarried: g.rivalCarried,
    groupsCarried: g.groupsCarried, goal: GOAL, income: g.income, wages: g.wages,
    places: g.places.map((p) => ({
      id: p.id, name: p.name, x: p.x, z: p.z, lit: p.lit,
      changesIn: p.id === 0 ? 0 : Math.max(0, Math.round((p.changesAt - g.time) * 10) / 10),
      inside: p.inside, garage: p.garage,
      singles: p.queue.filter((v) => v.size <= 2).reduce((n, v) => n + v.size, 0),
      groups: p.queue.filter((v) => v.size > 2).reduce((n, v) => n + v.size, 0),
      largestGroup: p.queue.reduce((n, v) => Math.max(n, v.size), 0),
    })),
    routes: g.routes.map((r) => ({ id: r.id, start: r.from, end: r.to, fare: r.fare })),
    cars: g.cars.filter((c) => c.owner === "wen").map((c) => ({
      id: c.id, kind: c.kind, x: c.x, z: c.z, at: c.at, target: c.target,
      capacity: c.capacity, route: c.route, parked: c.parked, riders: load(c),
    })),
    sorel: g.cars.filter((c) => c.owner === "sorel").map((c) => ({
      id: c.id, x: c.x, z: c.z, at: c.at, target: c.target, riders: load(c),
    })),
    player: { x: g.cars[0].x, z: g.cars[0].z },
    message: g.message, over: g.over, won: g.won, killedBy: g.killedBy,
  };
}
