import { LEVELS, RULES, TIMES } from "../data/city";
import type { Car, Game, LossRecord, Party, Place } from "./types";
import { desiredFare, sorelFareFor } from "./game";
import { driverProfile } from "../data/city";
import { newVisitor, party, people, random } from "./riders";
import { effectiveRoute, fleetOf, serves } from "./economy";

const patienceLimit = (g: Game) => g.quick ? 16 : RULES.patience;
export const clockLabel = (t: number) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

export function charging(g: Game): boolean {
  return !!g.sweep && (g.quick || g.clock < TIMES.festival) && g.clock >= g.sweep.end && g.clock < g.sweep.chargeEnd;
}
export function sweeping(g: Game): boolean {
  return !!g.sweep && g.clock >= g.sweep.start && g.clock < g.sweep.end;
}

export function recordLoss(g: Game, kind: LossRecord["kind"], place: number, dest: number, count: number, cause?: LossRecord["cause"]) {
  g.losses ??= [];
  const r = g.losses.find((x) => x.kind === kind && x.place === place && x.dest === dest && x.cause === cause);
  if (r) r.count += count;
  else g.losses.push({ kind, place, dest, count, ...(cause ? { cause } : {}) });
}

export function whyMissed(g: Game, p: Place, q: Party, rival?: Car): LossRecord["kind"] {
  const fleet = fleetOf(g).filter((c) => !c.parked);
  const fitting = fleet.filter((c) => c.capacity >= q.size);
  const serving = fleet.filter((c) => {
    const r = effectiveRoute(g, c);
    return c.dispatch === p.id || (r && serves(r, p.id, q.dest));
  });
  if (!serving.length) return fitting.length || !fleet.length ? "route" : "seats";
  const able = serving.filter((c) => c.capacity >= q.size);
  if (!able.length) return "seats";
  const fareOf = (c: Car) => {
    if (c.dispatch === p.id) return g.routes.find((r) => serves(r, p.id, q.dest))?.fare ??
      (p.home ? desiredFare(g, p.id, q.dest) : 4);
    return effectiveRoute(g, c)?.fare ?? 4;
  };
  const fares = able.map(fareOf);
  const best = Math.min(...fares);
  const waited = g.time - q.since > patienceLimit(g) * .65;
  const accepting = able.filter((c) => {
    if (g.routeRule === "dull") return true;
    const familiar = c.homeFamiliar.includes(p.id) ||
      (!g.quick && driverProfile(c.driver).trait === "local" && driverProfile(c.driver).favorite === p.id);
    const limit = waited ? 6 : Math.min(6, (q.size <= 3 ? 4 : 6) + (familiar ? 2 : 0));
    return fareOf(c) <= limit;
  });
  if (!accepting.length) return "fare";
  const rivalFare = rival ? sorelFareFor(g, rival, p) : p.sorelFare;
  const present = accepting.some((c) => (!c.passengers.length || c.deliver === q.dest) &&
    (c.at === p.id || c.target === p.id));
  if (present && best > rivalFare && g.routeRule !== "dull") return "fare";
  return "late";
}

export function largestLoss(g: Game): string {
  const losses = g.losses ?? [];
  const period = !g.quick && g.clock >= TIMES.festival ? " during the festival" : "";
  if (!losses.length) return "";
  // Find the two-way route where the most riders were lost, then explain that route.
  const groups = new Map<string, LossRecord[]>();
  for (const l of losses) {
    const key = Math.min(l.place, l.dest) + ":" + Math.max(l.place, l.dest);
    const list = groups.get(key) ?? [];
    list.push(l);
    groups.set(key, list);
  }
  const sum = (ls: LossRecord[]) => ls.reduce((n, l) => n + l.count, 0);
  const priority = (ls: LossRecord[]) => sum(ls);
  const worst = [...groups.values()].sort((a, b) => priority(b) - priority(a))[0];
  const kinds: LossRecord["kind"][] = ["route", "seats", "fare", "late", "walked"];
  const causeOf = (l: LossRecord) => l.kind === "walked" && l.cause ? l.cause : l.kind;
  const total = (k: LossRecord["kind"]) => sum(worst.filter((l) => causeOf(l) === k));
  const kind = kinds.slice().sort((a, b) => total(b) - total(a))[0];
  const main = worst.filter((l) => causeOf(l) === kind);
  const n = total(kind);
  const routeTotal = sum(worst);
  const from = g.places[Math.min(worst[0].place, worst[0].dest)].name;
  const to = g.places[Math.max(worst[0].place, worst[0].dest)].name;
  const where = from === to ? from : from + "–" + to;
  const walked = sum(main.filter((l) => l.kind === "walked"));
  const sorel = n - walked;
  const direction = [...new Set(main.map((l) => l.place))].sort((a,b) =>
    sum(main.filter(l => l.place === b)) - sum(main.filter(l => l.place === a)))[0];
  const outcome = [
    sorel ? sorel + " took Sorel" : "",
    walked ? walked + " walked away" : ""
  ].filter(Boolean).join(" and ");
  const prefix = "Biggest loss" + period + ": " + where + ", " + routeTotal + " riders lost. ";
  const detail = (reason: string) => outcome + " " + reason + " Main pickup: " + g.places[direction].name + ". ";
  switch (kind) {
    case "route": return prefix + detail("because no active car served those riders.") + "Draw this route or move a route or garage here.";
    case "seats": return prefix + detail("because your cars here were too small for their groups.") + "Send or upgrade to larger vans for this route.";
    case "fare": return prefix + detail("because of your fare on this route.") + "Lower the fare here with W when Sorel competes.";
    case "late": return prefix + detail("before your assigned cars could collect them.") + "Move another route here or send free cars before crowds leave.";
    case "walked": return prefix + detail("after waiting too long.") + "Send a car that fits them before the warning runs out.";
  }
}

function once(g: Game, key: string, t: number): boolean {
  if (g.clock < t || g.milestones.includes(key)) return false;
  g.milestones.push(key);
  return true;
}

export function nextOuting(g: Game): number {
  if (!g.quick) {
    const first = 210;
    // Groups gather between closings, starting while the first garage fills up.
    const n = Math.max(0, Math.floor((g.clock - first) / 45) + 1);
    return g.clock < first ? first : first + n * 45;
  }
  const begin = LEVELS[g.level].begin;
  return begin + (Math.floor(g.time / 12) + 1) * 12;
}

function outingsEnabled(g: Game) {
  if (g.routeRule === "dull") return false;
  if (!g.quick) return g.clock >= 180 && g.clock < TIMES.bao;
  return g.level >= 3 && g.level <= 5;
}

function announceOuting(g: Game, at: number) {
  const venues = g.places.filter((p) => p.open && !p.home && p.lit);
  if (!venues.length) return;
  let home = 0;
  if (g.places[4].open) {
    const count = g.milestones.filter((m) => m.startsWith("outing:")).length;
    home = count % 2 === 0 ? 4 : 0;
  }
  // Prefer a lit venue that will stay open long enough for the visitors to arrive.
  const suitable = venues.filter((p) => p.changesAt - at >= (g.quick ? 3 : 15));
  const choices = suitable.length ? suitable : venues;
  let dest = choices[Math.floor(random(g) * choices.length)].id;
  if (g.clock >= TIMES.festival && g.places[6].open && g.places[6].lit) dest = 6;
  g.outing = { home, dest, at };
  g.milestones.push("outing:" + at);
}

function releaseOuting(g: Game) {
  const o = g.outing!;
  g.outing = null;
  const p = g.places[o.home];
  let dest = o.dest;
  if (!g.places[dest].open || !g.places[dest].lit) {
    const other = g.places.find((v) => v.open && !v.home && v.lit);
    if (other) dest = other.id;
  }
  o.dest = dest;
  // Waiting single riders going to the same venue join their friends.
  const singles = p.queue.filter((q) => !q.bao && q.size === 1 && q.dest === dest);
  while (singles.length >= 5) {
    const take = singles.splice(0, Math.min(6, singles.length));
    for (const q of take) p.queue.splice(p.queue.indexOf(q), 1);
    const joined = party(g, take.map((q) => ({ id: q.ids[0], home: o.home, onward: false })), dest);
    // A newly formed group gives the player time to send a large enough car.
    joined.since = Math.max(Math.min(...take.map((q) => q.since)), g.time - patienceLimit(g) + (g.quick ? 10 : 45));
    joined.reason = "Friends going out together";
    p.queue.push(joined);
  }
  const late = g.clock >= TIMES.big;
  const sizes = g.quick ? (late ? [6, 6, 5, 7] : [5, 6, 5]) : late ? [5, 7, 6] :
    g.clock < TIMES.outings ? [4, 5, 2] : [5, 6, 2, 1];
  for (const size of sizes) {
    const q = party(g, Array.from({ length: size }, () => newVisitor(g, o.home)), dest);
    q.reason = "Friends going out together";
    p.queue.push(q);
  }
  g.message = (o.home === 4 ? "A train arrived at Station." : "Friends are going out from Apartments.") +
    " Groups are heading to " + g.places[dest].name + ".";
}

export function updateEvents(g: Game) {
  if (g.routeRule === "dull") return;
  if (!g.quick && once(g, "festival-account", TIMES.festival)) {
    g.losses = [];
  }
  if (outingsEnabled(g)) {
    if (!g.outing) {
      const lead = g.quick ? 3 : 30;
      const at = nextOuting(g);
      if (at - g.clock <= lead + 1e-8 && !g.milestones.includes("outing:" + at)) announceOuting(g, at);
    }
    if (g.outing && g.clock + 1e-8 >= g.outing.at) releaseOuting(g);
  } else if (g.outing) g.outing = null;

  // Shared garages: two venues close together, so the player must split the fleet.
  const pairs = !g.quick ? [TIMES.share + 30, TIMES.share + 85, TIMES.big + 65] : [];
  for (const t of pairs) {
    if (once(g, "pair-warning:" + t, t - 30)) {
      const west = g.places.filter((p) => [1, 2, 3].includes(p.id) && p.open && p.lit)
        .sort((a, b) => b.inside.length - a.inside.length || a.id - b.id)[0];
      const east = g.places[5];
      const second = east.open && east.lit ? east : g.places.find((p) => !p.home && p.open && p.lit && p !== west);
      if (west && second && west !== second) {
        west.changesAt = t;
        second.changesAt = t + 1;
        g.message = west.name + " and " + second.name + " will close together in 30 seconds. Move a route or garage for each venue.";
      }
    }
  }

  // Late evening: Sorel's six-seat cars discount groups at one venue, then recharge.
  const enabled = !g.quick ? g.clock >= TIMES.big : g.level === 4 || g.level === 5;
  if (!enabled) return;
  if (g.sweep && g.clock >= g.sweep.chargeEnd) g.sweep = null;
  if (!g.sweep) {
    const candidates = g.places.filter((p) => p.open && !p.home && p.id !== g.sorelTarget);
    const pool = candidates.length ? candidates : g.places.filter((p) => p.open && !p.home);
    pool.sort((a, b) => (b.inside.length + people(b.queue)) - (a.inside.length + people(a.queue)) || a.id - b.id);
    const pick = pool[0];
    if (pick) {
      const warn = g.quick ? 3 : 25, active = g.quick ? 8 : 40, charge = g.quick ? 8 : 30;
      g.sweep = { place: pick.id, start: g.clock + warn, end: g.clock + warn + active, chargeEnd: g.clock + warn + active + charge };
      g.message = "Sorel's six-seat cars will take groups for $1 at " + pick.name + " in " + warn + " seconds.";
    }
  }
  const sw = g.sweep;
  if (sw && once(g, "sweep-start:" + sw.start.toFixed(2), sw.start)) {
    for (const c of g.cars) {
      if (c.owner === "sorel" && c.kind === "sorelvan" && !c.passengers.length) {
        c.wait = Math.min(c.wait, .1);
      }
    }
    g.message = "Sorel is taking groups for $1 at " + g.places[sw.place].name + ". Leave this venue to your biggest vans or serve another one.";
  }
  if (sw && once(g, "sweep-end:" + sw.start.toFixed(2), sw.end)) {
    g.message = charging(g) ? "Sorel's six-seat cars are recharging. Groups are yours while they charge." :
      "Sorel's discount has ended. During the festival its six-seat cars keep working.";
  }
}

export function eventText(g: Game): string[] {
  const out: string[] = [];
  if (g.outing) {
    const o = g.outing;
    out.push((o.home === 4 ? "Train arriving at Station" : "Friends gathering at Apartments") + " in " +
      Math.max(0, Math.ceil(o.at - g.clock)) + "s → " + g.places[o.dest].name + ". Large groups; send vans with Space or draw a route.");
  }
  if (g.sweep) {
    const s = g.sweep, name = g.places[s.place].name;
    if (g.clock < s.start) out.push("Sorel group discount at " + name + " in " + Math.ceil(s.start - g.clock) + "s ($1; takes groups up to 6)");
    else if (g.clock < s.end) out.push("Sorel group discount at " + name + ": $1 for " + Math.ceil(s.end - g.clock) + "s. Serve other venues or send 8-seat vans.");
    else if (charging(g)) out.push("Sorel's six-seat cars recharge for " + Math.ceil(s.chargeEnd - g.clock) + "s and take no new riders. Compete for groups now.");
    else out.push("Sorel's discount has ended. Festival Sorel cars keep working; next discount soon.");
  }
  return out;
}

