import { RULES, TIMES, VEHICLES } from "../data/city";
import type { Car, Game, InvestKind, Party, Place } from "./types";
import { effectiveRoute, fleetOf, serves } from "./economy";
import { newVisitor, party, people } from "./riders";

export const INVEST_OPENS = 360;
export const UPGRADE_OPENS = 180;

export function festivalNight(g: Game): boolean {
  return (!g.quick || g.level === 5) && g.clock >= TIMES.festival;
}

// The evening's seed decides where festival visitors gather. Shown two minutes ahead.
export function festivalHome(g: Game): number {
  if (g.quick) return 0;
  return Math.abs(g.seed) % 2 === 0 ? 4 : 0;
}

// At 14:00 groups already at two other venues go together to Festival Square.
export function festivalVenues(g: Game): number[] {
  return festivalHome(g) === 4 ? [2, 3] : [2, 5];
}
export function festivalGathering(g: Game): number {
  if (!g.quick && g.clock >= TIMES.festival + 60) return festivalVenues(g)[0];
  return festivalHome(g);
}

export function festivalAssigned(g: Game, c: Car): boolean {
  if (!festivalNight(g) || c.owner !== "wen") return false;
  const r = g.routes.find((r) => r.id === c.route);
  return !!r && (r.from === 6 || r.to === 6);
}

export function garageOpens(g: Game): number {
  return g.quick ? VEHICLES.garage.opens : RULES.earlyGarage;
}

export function investmentPrice(g: Game, kind: InvestKind): number {
  const n = (g.investments ?? []).filter((i) => i.kind === kind).length;
  if (kind === "sponsor") return Math.min(850, 400 + n * 150);
  if (kind === "workshop") return Math.min(1000, 600 + n * 200);
  return 750 + n * 450;
}

export function investmentError(g: Game, kind: InvestKind, place: number): string | null {
  if (g.quick || g.mode !== "both") return "Investments are available in the full evening.";
  if (g.clock < INVEST_OPENS) return "Investments open at 6:00.";
  const p = g.places[place];
  if (!p?.open) return "Choose an open place.";
  const price = investmentPrice(g, kind);
  if (kind === "sponsor") {
    if (p.home) return "Choose a venue to sponsor its neon.";
    if (g.clock >= TIMES.festivalClose - 40) return "Too late to sponsor a venue tonight.";
    if (!p.lit) return p.name + " is dark. Sponsor a lit venue.";
    if ((g.investments ?? []).some((i) => i.kind === "sponsor" && i.waves < 4)) return "A sponsored venue is already bringing visitors. Wait until its last group arrives.";
  } else if (kind === "workshop") {
    if (!p.garage) return "Choose one of your garages for a workshop.";
    if ((g.workshops ?? []).includes(place)) return p.name + " already has a workshop.";
  } else if (kind === "host") {
    if (g.clock < TIMES.big) return "Festival hosting opens at 11:00.";
    if (g.clock >= TIMES.bao - 20) return "Too late to host festival visitors.";
    const hosts = (g.investments ?? []).filter((i) => i.kind === "host");
    if (hosts.length && (g.clock < TIMES.festival || hosts.some((i) => i.waves < 5)))
      return "Your festival guests are still arriving. You can host again during the festival after the last group arrives.";
  } else return "Choose an investment.";
  if (g.cash < price) return "Need $" + Math.ceil(price - g.cash) + " more for this investment.";
  return null;
}

export function sponsorHome(g: Game, place: number): number {
  if (!g.places[4].open) return 0;
  const p = g.places[place];
  const d = (h: number) => Math.abs(p.x - g.places[h].x) + Math.abs(p.z - g.places[h].z);
  return d(4) < d(0) ? 4 : 0;
}

export function invest(g: Game, kind: InvestKind, place: number): string | null {
  const error = investmentError(g, kind, place);
  if (error) return error;
  const cost = investmentPrice(g, kind);
  const home = kind === "host" ? festivalHome(g) : sponsorHome(g, place);
  const target = kind === "host" ? 6 : place;
  g.cash -= cost; g.spent += cost;
  g.investments ??= [];
  g.investments.push({ kind, place: target, home, start: g.clock, waves: kind === "workshop" ? 4 : 0, cost });
  if (kind === "workshop") {
    g.workshops ??= [];
    g.workshops.push(place);
    g.message = "Workshop opened at " + g.places[place].name + ". Its cars drive 35% faster.";
  } else if (kind === "sponsor") {
    const p = g.places[place];
    let until = g.clock + 80;
    if (p.id === 6) until = Math.min(until, TIMES.festivalClose);
    if (p.id === 1 && g.clock < TIMES.marketClose && until > TIMES.marketClose) until = TIMES.marketClose;
    p.changesAt = Math.max(p.changesAt, until);
    g.sorelTarget = place;
    g.sorelRoute = -1;
    g.followAt = g.time + 15;
    g.message = "Sponsored " + p.name + ". Groups leave " + g.places[home].name + " for " + p.name +
      " in four waves. Sorel is heading there too.";
  } else {
    g.message = "You are hosting the festival. Extra groups will gather at " + g.places[home].name +
      " and at Station; host groups prefer Wen when your cars serve them.";
  }
  return null;
}

export function upgradePlan(g: Game, cars: Car[]) {
  const eligible = cars.filter((c) => c.owner === "wen" &&
    (c.kind === "taxi" || (c.kind === "van" && g.clock >= TIMES.big)));
  const items = eligible.map((c) => {
    const kind: "van" | "bigvan" = g.clock >= TIMES.big ? "bigvan" : "van";
    const cost = c.kind === "taxi" ? (kind === "van" ? 70 : 240) : 200;
    return { c, kind, cost };
  });
  return { items, cost: items.reduce((n, x) => n + x.cost, 0) };
}

export function upgrade(g: Game, cars: Car[]): string | null {
  if (g.quick || g.mode !== "both") return "Upgrading cars is available in the full evening.";
  if (g.clock < UPGRADE_OPENS) return "Cars can be upgraded from 3:00.";
  const plan = upgradePlan(g, cars);
  if (!plan.items.length) return "Select taxis to upgrade, or vans from 11:00.";
  if (g.cash < plan.cost) return "Need $" + Math.ceil(plan.cost - g.cash) + " more to upgrade these cars.";
  g.cash -= plan.cost; g.spent += plan.cost;
  for (const { c, kind } of plan.items) {
    c.kind = kind;
    c.capacity = VEHICLES[kind].seats;
    c.price = VEHICLES[kind].price;
  }
  g.message = "Upgraded " + plan.items.length + " car" + (plan.items.length === 1 ? "" : "s") +
    " for $" + plan.cost + ". Drivers stay on their routes.";
  return null;
}

function addGroups(g: Game, home: number, dest: number, sizes: number[], reason: string, loyal = false) {
  // Visitors gathering at a venue still return to Apartments or Station afterwards.
  const residence = g.places[home].home ? home : (g.places[4].open && g.nextRider % 2 === 0 ? 4 : 0);
  for (const size of sizes) {
    if (size <= 0) continue;
    const q = party(g, Array.from({ length: size }, () => newVisitor(g, residence)), dest);
    q.reason = reason;
    if (loyal) q.loyal = true;
    g.places[home].queue.push(q);
  }
}

// Earlier group rides bring some regulars back for the festival.
export function returningRegulars(g: Game): number {
  return Math.min(60, Math.floor((g.regulars ?? 0) / 8 / 6) * 6);
}

export function updateFleetEvents(g: Game) {
  if (g.quick) return;
  for (const i of g.investments ?? []) {
    if (i.kind === "sponsor" && i.waves < 4) {
      const due = i.start + 10 + i.waves * 20;
      if (g.clock + 1e-8 >= due) {
        i.waves++;
        let dest = i.place;
        if (!g.places[dest].lit) {
          const other = g.places.find((p) => p.open && !p.home && p.lit);
          if (other) dest = other.id;
        }
        addGroups(g, i.home, dest, g.clock >= TIMES.big ? [5, 6, 7, 6] : [5, 6, 5, 6], "Visitors drawn by sponsored neon");
        g.message = "Sponsored neon: groups at " + g.places[i.home].name + " are going to " + g.places[dest].name + ".";
      }
    }
    if (i.kind === "host" && i.waves < 5 && g.clock >= TIMES.festival) {
      const late = i.start >= TIMES.festivalClose - 60;
      const due = Math.max(i.start, TIMES.festival) + (late ? 2 + i.waves * 3 : 10 + i.waves * 12);
      if (g.clock + 1e-8 >= due) {
        i.waves++;
        if (g.places[6].lit) {
          const home = g.clock >= TIMES.festival + 60 ? festivalVenues(g)[i.waves % 2] :
            i.waves % 2 === 1 ? festivalHome(g) : (festivalHome(g) === 4 ? 0 : 4);
          addGroups(g, home, 6, [6, 6, 8, 5], "Festival guests; prefer Wen", true);
          g.message = "Festival guests at " + g.places[home].name + " are going to Festival Square.";
        } else {
          const dest = i.waves % 2 === 1 ? 4 : 0;
          addGroups(g, 6, dest, [6, 6, 6, 6], "Festival guests returning; prefer Wen", true);
          for (const q of g.places[6].queue) {
            if (q.reason === "Festival guests returning; prefer Wen" && q.since === g.time) q.home = dest;
          }
          g.message = "Hosted festival guests at Festival Square are returning to " + g.places[dest].name + ".";
        }
      }
    }
  }

  const festivalWaves = [795, 815, 835, 855, 875, 890];
  for (let n = 0; n < festivalWaves.length; n++) {
    const t = festivalWaves[n], key = "festival-wave:" + t;
    if (g.clock < t || g.milestones.includes(key)) continue;
    g.milestones.push(key);
    const second = g.clock >= TIMES.festival + 60;
    const venues = festivalVenues(g);
    const home = second ? venues[n % 2] : festivalHome(g);
    addGroups(g, home, 6, second ? [6, 7, 6, 5] : [5, 6, 7], "Festival crowd");
    // Return one portion of the evening's regulars with each wave.
    const total = returningRegulars(g);
    const before = Math.floor(total * n / festivalWaves.length / 2) * 2;
    const after = n === festivalWaves.length - 1 ? total : Math.floor(total * (n + 1) / festivalWaves.length / 2) * 2;
    let left = after - before;
    const sizes: number[] = [];
    while (left > 6) { sizes.push(6); left -= 6; }
    if (left > 0) sizes.push(left);
    addGroups(g, home, 6, sizes, "Wen regulars returning for the festival", true);
  }
}

export type Uncovered = { place: Place; dest: number; count: number; largest: number; groups: number; since: number };

export function serviceCars(g: Game, place: number, q: Party): Car[] {
  return fleetOf(g).filter((c) => {
    if (c.parked || c.capacity < q.size) return false;
    if (c.dispatch === place) return true;
    const r = effectiveRoute(g, c);
    return !!r && serves(r, place, q.dest);
  });
}

export function uncovered(g: Game): Uncovered[] {
  const out: Uncovered[] = [];
  for (const p of g.places) {
    if (!p.open) continue;
    for (const q of p.queue) {
      if (q.bao || serviceCars(g, p.id, q).length) continue;
      let u = out.find((x) => x.place.id === p.id && x.dest === q.dest);
      if (!u) {
        u = { place: p, dest: q.dest, count: 0, largest: 0, groups: 0, since: q.since };
        out.push(u);
      }
      u.count += q.size;
      u.largest = Math.max(u.largest, q.size);
      if (q.size > 2) u.groups += q.size;
      u.since = Math.min(u.since, q.since);
    }
  }
  return out.sort((a, b) => (b.groups * 2 + b.count) - (a.groups * 2 + a.count));
}

export function neededVehicle(size: number): "taxi" | "van" | "bigvan" {
  return size > 6 ? "bigvan" : size > 4 ? "van" : "taxi";
}

export function waitingAt(g: Game, a: number, b: number): number {
  return people(g.places[a].queue.filter((q) => q.dest === b));
}
