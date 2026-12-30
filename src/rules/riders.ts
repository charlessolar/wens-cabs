import { LEVELS, PLACES, TIMES, VEHICLES, DRIVERS, RULES } from "../data/city";
import type { CarKind } from "../data/city";
import { festivalGathering, festivalVenues } from "./fleet";
import type { Car, Game, Party, Place, Visitor } from "./types";

export function random(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const load = (c: Car) => c.passengers.reduce((n, p) => n + p.size, 0);
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
export const people = (ps: Party[]) => ps.reduce((n, p) => n + p.size, 0);

export function newVisitor(g: Game, home: number): Visitor {
  g.spawned++;
  return { id: g.nextRider++, home, onward: false };
}
export function party(g: Game, vs: Visitor[], dest: number): Party {
  return {
    id: g.nextId++, size: vs.length, ids: vs.map((v) => v.id), dest, home: vs[0].home,
    since: g.time, reason: vs.length > 2 ? "Staying together" : "Waiting for a ride",
    fare: 0, onward: dest !== vs[0].home && !g.places[dest]?.home,
  };
}
export function single(g: Game, home = 0, dest = -1): Party {
  const v = newVisitor(g, home);
  if (dest < 0) dest = chooseVenue(g, home);
  return party(g, [v], dest);
}

export function chooseVenue(g: Game, home: number): number {
  const open = g.places.filter((p) => p.open && !p.home && p.lit);
  if (!open.length) return 1;
  const weight = (p: Place) => {
    let w = p.attraction / (dist(g.places[home], p) + 4);
    if (g.clock >= TIMES.festival && p.id === 6) w *= g.quick ? 4 : 8;
    if (!g.quick && (g.investments ?? []).some((i) => i.kind === "sponsor" && i.place === p.id && g.clock < i.start + 80)) w *= 2;
    if (g.clock >= TIMES.festivalClose && home === 6) w *= 1;
    return w;
  };
  let n = random(g) * open.reduce((s, p) => s + weight(p), 0);
  for (const p of open) { n -= weight(p); if (n <= 0) return p.id; }
  return open[open.length - 1].id;
}

export function spawn(g: Game, home?: number) {
  let h = home ?? 0;
  if (home === undefined && g.places[4]?.open) {
    const r = random(g);
    if (g.clock >= TIMES.festival && g.clock < TIMES.festivalClose) {
      const gathering = festivalGathering(g);
      h = g.quick ? (r < 0.8 ? 0 : 4) : (r < 0.8 ? gathering : (gathering === 0 ? 4 : 0));
    }
    else if (g.clock >= TIMES.festivalClose) h = r < 0.25 ? 0 : 4;
    else h = r < 0.5 ? 0 : 4;
  }
  if (home === undefined && g.quick && (g.level === 3 || g.level === 4) && random(g) < .7) {
    const venues = g.places.filter((p) => p.open && !p.home && p.lit && p.id !== 6);
    if (venues.length) {
      const origin = g.level === 3 || random(g) < .5 ? 4 : 0;
      const dest = venues[Math.floor(random(g) * venues.length)].id;
      g.places[origin].queue.push(single(g, origin, dest));
      return;
    }
  }
  if (home === undefined && !g.quick && g.clock >= TIMES.festival + 60 && g.clock < TIMES.festivalClose) {
    const venues = festivalVenues(g);
    // Most later festival visitors leave Noodle Hall or the other announced venue.
    const id = g.nextRider;
    if (id % 6 !== 0) {
      const origin = venues[id % 2];
      g.places[origin].queue.push(single(g, h, 6));
      const q = g.places[origin].queue[g.places[origin].queue.length - 1];
      q.home = g.places[h].home ? h : 0;
      return;
    }
  }
  if (home === undefined && !g.quick && !g.places[h].home) {
    const residence = g.nextRider % 2 === 0 ? 4 : 0;
    const q = single(g, residence);
    if (q.dest === h) q.dest = 6;
    g.places[h].queue.push(q);
    return;
  }
  g.places[h].queue.push(single(g, h));
}

export function makeGroups(g: Game, p: Place, visitors: Visitor[], atCurb = false) {
  const buckets = new Map<number, Visitor[]>();
  const push = (d: number, vs: Visitor[]) => {
    if (!vs.length) return;
    if (atCurb) {
      for (const v of vs) {
        const q = party(g, [v], d);
        q.reason = "Waiting for friends at the curb";
        p.queue.push(q);
      }
    } else p.queue.push(party(g, vs, d));
  };
  for (const v of visitors) {
    let d = v.home;
    if (v.member) continue;
    if (v.group) {
      p.queue.push({ ...v.group, id: g.nextId++, dest: v.home, since: g.time, fare: 0, onward: false });
      continue;
    }
    if (!v.onward && g.clock >= TIMES.canal && random(g) < (p.id === 6 && g.clock >= TIMES.festival ? 0 : 0.25)) {
      const others = g.places.filter((q) => q.open && !q.home && q.lit && q.id !== p.id);
      if (others.length) d = others[Math.floor(random(g) * others.length)].id;
    }
    // After the festival sign goes dark, most festival groups leave toward Station.
    if (p.id === 6 && g.clock >= TIMES.festivalClose && g.places[4].open && d === v.home) {
      d = random(g) < 0.7 ? 4 : 0;
    }
    const bucket = buckets.get(d) ?? [];
    bucket.push(v);
    buckets.set(d, bucket);
  }
  for (const [d, bucket] of buckets) {
    let i = 0;
    while (i < bucket.length) {
      const left = bucket.length - i;
      if (left < 3) { push(d, bucket.slice(i)); break; }
      if (random(g) < (g.largeGroups ? 0.05 : 0.30) && left > 3) { push(d, bucket.slice(i, i + 1)); i++; continue; }
      let size = g.largeGroups ? 4 + Math.floor(random(g) * 3) : 3 + Math.floor(random(g) * 2);
      if (g.clock >= TIMES.big && random(g) < 0.5) size = 7 + Math.floor(random(g) * 2);
      size = Math.min(size, left);
      if (left - size > 0 && left - size < 3) {
        const max = g.clock >= TIMES.big ? 8 : 6;
        if (left <= max) size = left;
        else size = left - 3;
      }
      push(d, bucket.slice(i, i + size));
      i += size;
    }
  }
}

export function enterVenue(g: Game, p: Place, q: Party) {
  if (!p.lit) {
    // A late arrival joins a waiting party when there is room.
    const max = g.clock >= TIMES.big ? 8 : 6;
    for (let i = 0; i < q.ids.length; i++) {
      const existing = p.queue.find((w) => !w.bao && !w.onward && w.dest === q.home && w.size < max && w.size >= 1);
      if (q.size > 2) {
        p.queue.push({ ...q, id: g.nextId++, dest: q.home, since: g.time, fare: 0, onward: false });
        return;
      }
      if (existing) {
        existing.ids.push(q.ids[i]); existing.size++;
        if (!g.quick && (existing.size === 5 || existing.size === 7)) {
          // Growing past a vehicle's seats starts a new warning period.
          existing.since = Math.max(existing.since, g.time - RULES.patience + 40);
        }
      } else {
        p.queue.push(party(g, [{ id: q.ids[i], home: q.home, onward: true }], q.home));
      }
    }
    return;
  }
  if (q.size > 2) {
    const group: Party = { ...q, ids: [...q.ids], dest: q.home, onward: false, fare: 0 };
    q.ids.forEach((id, i) => p.inside.push({ id, home: q.home, onward: true, ...(i === 0 ? { group } : { member: true }) }));
    return;
  }
  for (const id of q.ids) p.inside.push({ id, home: q.home, onward: false });
}

export function closeVenue(g: Game, p: Place) {
  p.lit = false;
  const visitors = p.inside;
  p.inside = [];
  if (g.routeRule === "dull") {
    for (const v of visitors) p.queue.push(party(g, [v], v.home));
  } else makeGroups(g, p, visitors, g.routeRule === "curb");
  g.message = p.name + " signs are dark. Friends are heading home together.";
}

export function updateGroupVariants(g: Game) {
  if (g.routeRule === "early") {
    for (const p of g.places) {
      if (!p.home && p.lit && p.inside.length >= 4) {
        const take = p.inside.splice(0, 4);
        while (p.inside.length && p.inside[0].member) take.push(p.inside.shift()!);
        makeGroups(g, p, take);
      }
    }
  } else if (g.routeRule === "curb" && g.steps % 10 === 0) {
    for (const p of g.places) {
      if (p.home) continue;
      const waiting = p.queue.filter((q) => q.reason === "Waiting for friends at the curb" && g.time - q.since >= 2);
      const dests = [...new Set(waiting.map((q) => q.dest))];
      for (const d of dests) {
        const same = waiting.filter((q) => q.dest === d);
        if (same.length < 3) continue;
        const take = same.slice(0, 6);
        p.queue = p.queue.filter((q) => !take.includes(q));
        p.queue.push(party(g, take.map((q) => ({ id: q.ids[0], home: q.home, onward: false })), d));
      }
    }
  }
}

export function addCar(g: Game, owner: Car["owner"], kind: CarKind, at: number): Car {
  const p = g.places[at];
  const fleet = g.cars.filter((c) => c.owner === "wen").length;
  const capacity = owner === "sorel" ? (kind === "sorelvan" ? 6 : 2) :
    kind === "taxi" || kind === "van" || kind === "bigvan" ? VEHICLES[kind].seats : 4;
  const c: Car = {
    id: g.nextId++, owner, kind, x: p.x, z: p.z, at, target: -1, capacity,
    route: -1, parked: false, passengers: [], deliver: -1, wait: 0, dispatch: -1,
    garage: at, driver: owner === "wen" ? (DRIVERS.find((d) => !g.cars.some((c) => c.driver === d)) ?? DRIVERS[fleet % DRIVERS.length]) : "",
    fatigue: 0, loan: -1, price: owner === "wen" && (kind === "taxi" || kind === "van" || kind === "bigvan") ? VEHICLES[kind].price : 0,
    earned: 0, trips: 0, emptyTrips: 0, curbWait: 0, curb: false, homeFamiliar: [],
  };
  g.cars.push(c);
  return c;
}

export function createBase(seed: number, level: number): Game {
  const spec = LEVELS[level] ?? LEVELS[1];
  const actual = LEVELS[level] ? level : 1;
  const mixed = (seed ^ 0x9e3779b9) >>> 0;
  const g: Game = {
    largeGroups: false,
    seed: seed >>> 0, rng: mixed, steps: 0, time: 0, clock: spec.begin,
    level: actual, mode: spec.mode, quick: actual !== 0, endAt: spec.duration,
    routeRule: spec.routeRule, fleetRule: spec.fleetRule,
    cash: RULES.startCash, places: [], routes: [], cars: [],
    carried: 0, rivalCarried: 0, groupsCarried: 0, festival: 0, rivalFestival: 0,
    income: 0, wages: 0, spent: 0, sold: 0, startCash: RULES.startCash,
    nextId: 1, nextRider: 1, spawned: 0, homeCount: 0, walked: 0,
    missedGroups: 0, emptyWages: 0, over: false, won: false, killedBy: null,
    message: "Draw a route from Apartments to a lit venue.", lastHonk: -10, bestMoments: 0,
    sorelTarget: -1, sorelRoute: -1, followAt: -1, links: [], loans: 0,
    dispatchReady: 0, spawnDebt: 0, wageClock: 0, deliveries: [], milestones: [],
    bao: 0, events: [],
  };
  g.places = PLACES.map((p) => ({
    id: p.id, name: p.name, x: p.x, z: p.z, home: p.home, open: spec.begin >= p.opens,
    lit: spec.begin >= p.opens, changesAt: Infinity, inside: [], queue: [],
    garage: p.id === 0, attraction: 0.7 + random(g) * 0.8, sorelFare: 2,
    priceChangesAt: Infinity, sorelNextFare: 2,
  }));
  return g;
}

